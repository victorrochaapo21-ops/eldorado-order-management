const db = require('../database/database');
const registrarHistorico = require('../utils/historico');
const executarTransacao = require('../utils/transacao');

// ========================================
// CONSULTAR RESUMO FINANCEIRO
// ========================================

function consultarFinanceiro(req, res) {

    try {

        const { id } = req.params;

        const encomenda = db.prepare(`
            SELECT id, valor_total_centavos, status
            FROM encomendas
            WHERE id = ?
        `).get(id);

        if (!encomenda) {
            return res.status(404).json({
                erro: 'Encomenda não encontrada'
            });
        }

        const pagamentos = db.prepare(`
            SELECT *,
                   valor_centavos / 100.0 AS valor
            FROM pagamentos
            WHERE encomenda_id = ?
            ORDER BY id ASC
        `).all(id);

        const totalPago = pagamentos.reduce(
            (total, pagamento) =>
                total + pagamento.valor_centavos, 0
        );

        const valorTotal =
            encomenda.valor_total_centavos;

        const entrada = Math.ceil(valorTotal / 2);

        const saldo = valorTotal - totalPago;

        let situacao = 'Entrada pendente';

        if (totalPago >= valorTotal) {

            situacao = 'Quitado';

        } else if (totalPago >= entrada) {

            situacao = 'Entrada recebida';

        }

        return res.json({
            encomenda_id: encomenda.id,
            valor_total: valorTotal / 100,
            entrada_minima: entrada / 100,
            total_pago: totalPago / 100,
            saldo_restante: saldo / 100,
            situacao_financeira: situacao,
            status_encomenda: encomenda.status,
            pagamentos
        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao consultar financeiro'
        });

    }

}

// ========================================
// FORMATAR VALOR MONETÁRIO
// ========================================

function formatarMoeda(centavos) {

    return (centavos / 100).toLocaleString(
        'pt-BR',
        {
            style: 'currency',
            currency: 'BRL'
        }
    );

}

// ========================================
// REGISTRAR PAGAMENTO
// ========================================

function registrarPagamento(req, res) {

    try {

        const id = Number(req.params.id);

        const {
            valor,
            forma_pagamento
        } = req.body || {};

        const formasPermitidas = [
            'Pix',
            'Dinheiro',
            'Débito',
            'Crédito'
        ];

        // Validar ID

        if (
            !Number.isSafeInteger(id) ||
            id <= 0
        ) {
            return res.status(400).json({
                erro: 'ID da encomenda inválido'
            });
        }

        // Validar pagamento

        if (
            typeof valor !== 'number' ||
            !Number.isFinite(valor) ||
            valor <= 0 ||
            !Number.isSafeInteger(
                Math.round(valor * 100)
            ) ||
            Math.round(valor * 100) <= 0 ||
            !formasPermitidas.includes(
                forma_pagamento
            )
        ) {
            return res.status(400).json({
                erro: 'Valor ou forma de pagamento inválida'
            });
        }

        const valorCentavos = Math.round(
            valor * 100
        );

        // Executar transação SQLite

        const resultado = executarTransacao(() => {

            // Buscar encomenda

            const encomenda = db.prepare(`
                SELECT *
                FROM encomendas
                WHERE id = ?
            `).get(id);

            if (!encomenda) {

                return {
                    codigo: 404,
                    dados: {
                        erro: 'Encomenda não encontrada'
                    }
                };

            }

            // Impedir pagamento em pedidos cancelados

            if (encomenda.status === 'Cancelado') {

                return {
                    codigo: 409,
                    dados: {
                        erro: 'Encomenda cancelada'
                    }
                };

            }

            // Consultar pagamentos existentes

            const pagamentoAtual = db.prepare(`
                SELECT COALESCE(
                    SUM(valor_centavos), 0
                ) AS total
                FROM pagamentos
                WHERE encomenda_id = ?
            `).get(id);

            const totalPago = pagamentoAtual.total;

            const saldo =
                encomenda.valor_total_centavos -
                totalPago;

            // Impedir pagamento acima do saldo

            if (valorCentavos > saldo) {

                return {
                    codigo: 400,
                    dados: {
                        erro: 'Pagamento superior ao saldo restante',
                        saldo_restante: saldo / 100
                    }
                };

            }

            // Salvar pagamento

            const pagamento = db.prepare(`
                INSERT INTO pagamentos (
                    encomenda_id,
                    valor_centavos,
                    forma_pagamento
                )
                VALUES (?, ?, ?)
            `).run(
                id,
                valorCentavos,
                forma_pagamento
            );

            const pagamentoId = Number(
                pagamento.lastInsertRowid
            );

            const novoTotal =
                totalPago + valorCentavos;

            const novoSaldo =
                encomenda.valor_total_centavos -
                novoTotal;

            const entradaMinima = Math.ceil(
                encomenda.valor_total_centavos / 2
            );

            // Registrar pagamento no histórico

            registrarHistorico(
                req,
                'Recebimento de pagamento',
                'Financeiro',
                id,
                `Pagamento #${pagamentoId}; ` +
                `Valor: ${formatarMoeda(valorCentavos)}; ` +
                `Forma: ${forma_pagamento}; ` +
                `Total recebido: ${formatarMoeda(novoTotal)}; ` +
                `Saldo restante: ${formatarMoeda(novoSaldo)}`
            );

            // Confirmar encomenda ao atingir 50%

            if (
                novoTotal >= entradaMinima &&
                encomenda.status === 'Pendente'
            ) {

                db.prepare(`
                    UPDATE encomendas
                    SET status = 'Confirmado'
                    WHERE id = ?
                `).run(id);

                // Registrar confirmação no histórico

                registrarHistorico(
                    req,
                    'Confirmação de encomenda',
                    'Encomendas',
                    id,
                    'Entrada mínima de 50% atingida. ' +
                    'Status alterado de Pendente para Confirmado.'
                );

            }

            // Registrar quitação integral

            if (novoSaldo === 0) {

                registrarHistorico(
                    req,
                    'Quitação de encomenda',
                    'Financeiro',
                    id,
                    `Encomenda totalmente paga. ` +
                    `Valor total: ${formatarMoeda(novoTotal)}`
                );

            }

            // Retornar resultado da transação

            return {
                codigo: 201,
                dados: {
                    mensagem: 'Pagamento registrado com sucesso!',
                    pagamento_id: pagamentoId,
                    valor_recebido: valorCentavos / 100,
                    total_pago: novoTotal / 100,
                    saldo_restante: novoSaldo / 100
                }
            };

        });

        return res.status(
            resultado.codigo
        ).json(resultado.dados);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao registrar pagamento'
        });

    }

}

// ========================================
// EXPORTAR FUNÇÕES
// ========================================

module.exports = {
    consultarFinanceiro,
    registrarPagamento
};
