const db = require('../database/database');
const registrarHistorico = require('../utils/historico');
const executarTransacao = require('../utils/transacao');

// ========================================
// TRATAMENTO DE ERROS
// ========================================

function falhar(codigo, mensagem) {

    const erro = new Error(mensagem);

    erro.codigoHttp = codigo;

    throw erro;

}

function tratarErro(res, erro, mensagem) {

    if (erro.codigoHttp) {

        return res.status(erro.codigoHttp).json({
            erro: erro.message
        });

    }

    console.error(erro);

    return res.status(500).json({
        erro: mensagem
    });

}

// ========================================
// CONSULTA DE ENCOMENDAS
// ========================================

const consultaEncomendas = `
    SELECT
        e.*,
        c.nome AS cliente,
        c.telefone,
        p.nome AS produto,
        e.valor_total_centavos / 100.0 AS valor_total
    FROM encomendas e
    INNER JOIN clientes c ON e.cliente_id = c.id
    INNER JOIN produtos p ON e.produto_id = p.id
`;

// ========================================
// CONSULTAR ITENS DA ENCOMENDA
// ========================================

function consultarItens(id) {

    return db.prepare(`
        SELECT
            i.*,
            p.nome AS produto,
            p.categoria,
            i.valor_total_centavos / 100.0 AS valor_total
        FROM itens_encomenda i
        INNER JOIN produtos p ON i.produto_id = p.id
        WHERE i.encomenda_id = ?
        ORDER BY i.id ASC
    `).all(id);

}

// ========================================
// MONTAR ENCOMENDA COMPLETA
// ========================================

function montarEncomenda(encomenda) {

    const itens = consultarItens(encomenda.id);

    return {

        ...encomenda,

        produto: itens.length
            ? itens.map(item => item.produto).join(' + ')
            : encomenda.produto,

        total_itens: itens.length,

        itens

    };

}

// ========================================
// LISTAR ENCOMENDAS
// ========================================

function listarEncomendas(req, res) {

    try {

        const encomendas = db.prepare(`
            ${consultaEncomendas}
            ORDER BY e.data_retirada ASC,
                     e.hora_retirada ASC
        `).all();

        return res.json(
            encomendas.map(montarEncomenda)
        );

    } catch (erro) {

        return tratarErro(
            res,
            erro,
            'Erro ao consultar encomendas'
        );

    }

}

// ========================================
// BUSCAR ENCOMENDA
// ========================================

function buscarEncomenda(req, res) {

    try {

        const id = Number(req.params.id);

        validarId(id);

        const encomenda = db.prepare(`
            ${consultaEncomendas}
            WHERE e.id = ?
        `).get(id);

        if (!encomenda) {

            falhar(404, 'Encomenda não encontrada');

        }

        return res.json(
            montarEncomenda(encomenda)
        );

    } catch (erro) {

        return tratarErro(
            res,
            erro,
            'Erro ao consultar encomenda'
        );

    }

}

// ========================================
// VALIDAR ID
// ========================================

function validarId(id) {

    if (!Number.isSafeInteger(id) || id <= 0) {

        falhar(400, 'ID inválido');

    }

}

// ========================================
// VALIDAR DATA E HORÁRIO
// ========================================

function validarDataHorario(data, hora) {

    if (
        typeof data !== 'string' ||
        typeof hora !== 'string'
    ) {
        return false;
    }

    const dataConvertida = new Date(
        data + 'T00:00:00Z'
    );

    return (
        /^\d{4}-\d{2}-\d{2}$/.test(data) &&
        !Number.isNaN(dataConvertida.getTime()) &&
        dataConvertida.toISOString().slice(0, 10) === data &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(hora)
    );

}

// ========================================
// CONSULTAR PAGAMENTOS
// ========================================

function consultarPagamentos(id) {

    return db.prepare(`
        SELECT COALESCE(
            SUM(valor_centavos), 0
        ) AS total_pago
        FROM pagamentos
        WHERE encomenda_id = ?
    `).get(id);

}

// ========================================
// VALIDAR ITENS
// ========================================

function validarItens(itens) {

    if (
        !Array.isArray(itens) ||
        itens.length === 0 ||
        itens.length > 100
    ) {

        falhar(
            400,
            'Informe entre 1 e 100 itens na encomenda'
        );

    }

    return itens.map((item, indice) => {

        if (!item || typeof item !== 'object') {

            falhar(400, `Item ${indice + 1} inválido`);

        }

        const {
            produto_id,
            quantidade = 1,
            peso = null,
            sabor = '',
            recheio = '',
            decoracao = '',
            mensagem_bolo = '',
            observacoes = '',
            valor_total
        } = item;

        if (
            !Number.isSafeInteger(produto_id) ||
            produto_id <= 0
        ) {

            falhar(
                400,
                `Produto inválido no item ${indice + 1}`
            );

        }

        if (
            !Number.isSafeInteger(quantidade) ||
            quantidade <= 0
        ) {

            falhar(
                400,
                `Quantidade inválida no item ${indice + 1}`
            );

        }

        if (
            peso !== null &&
            (
                typeof peso !== 'number' ||
                !Number.isFinite(peso) ||
                peso <= 0
            )
        ) {

            falhar(
                400,
                `Peso inválido no item ${indice + 1}`
            );

        }

        const textos = [
            sabor,
            recheio,
            decoracao,
            mensagem_bolo,
            observacoes
        ];

        if (textos.some(
            texto => typeof texto !== 'string'
        )) {

            falhar(
                400,
                `Campos de texto inválidos no item ${indice + 1}`
            );

        }

        if (
            typeof valor_total !== 'number' ||
            !Number.isFinite(valor_total) ||
            valor_total <= 0
        ) {

            falhar(
                400,
                `Valor inválido no item ${indice + 1}`
            );

        }

        const valorCentavos = Math.round(
            valor_total * 100
        );

        if (
            !Number.isSafeInteger(valorCentavos) ||
            valorCentavos <= 0
        ) {

            falhar(
                400,
                `Valor monetário inválido no item ${indice + 1}`
            );

        }

        const produto = db.prepare(`
            SELECT id, nome
            FROM produtos
            WHERE id = ?
        `).get(produto_id);

        if (!produto) {

            falhar(
                404,
                `Produto do item ${indice + 1} não encontrado`
            );

        }

        return {

            produto_id,
            produto: produto.nome,
            quantidade,
            peso,
            sabor,
            recheio,
            decoracao,
            mensagem_bolo,
            observacoes,

            valor_total_centavos: valorCentavos

        };

    });

}

// ========================================
// CALCULAR VALOR TOTAL DA ENCOMENDA
// ========================================

function calcularTotal(itens) {

    let total = 0;

    for (const item of itens) {

        total += item.valor_total_centavos;

        if (!Number.isSafeInteger(total)) {

            falhar(400, 'Valor total acima do limite');

        }

    }

    if (total <= 0) {

        falhar(400, 'Valor total inválido');

    }

    return total;

}

// ========================================
// INSERIR ITENS
// ========================================

function inserirItens(encomendaId, itens) {

    const inserir = db.prepare(`
        INSERT INTO itens_encomenda (
            encomenda_id,
            produto_id,
            quantidade,
            peso,
            sabor,
            recheio,
            decoracao,
            mensagem_bolo,
            observacoes,
            valor_total_centavos
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of itens) {

        inserir.run(

            encomendaId,
            item.produto_id,
            item.quantidade,
            item.peso,
            item.sabor,
            item.recheio,
            item.decoracao,
            item.mensagem_bolo,
            item.observacoes,
            item.valor_total_centavos

        );

    }

}

// ========================================
// CADASTRAR ENCOMENDA
// ========================================

function cadastrarEncomenda(req, res) {

    try {

        const dados = req.body || {};

        const {
            cliente_id,
            data_retirada,
            hora_retirada
        } = dados;

        validarId(cliente_id);

        if (!validarDataHorario(
            data_retirada,
            hora_retirada
        )) {

            falhar(400, 'Data ou horário inválido');

        }

        const resultado = executarTransacao(() => {

            const cliente = db.prepare(`
                SELECT id
                FROM clientes
                WHERE id = ?
            `).get(cliente_id);

            if (!cliente) {

                falhar(404, 'Cliente não encontrado');

            }

            // Compatibilidade com formulário antigo

            const itensRecebidos =
                dados.itens !== undefined
                    ? dados.itens
                    : [dados];

            const itens = validarItens(
                itensRecebidos
            );

            const valorTotal = calcularTotal(itens);

            const primeiroItem = itens[0];

            // Cadastrar encomenda principal

            const registro = db.prepare(`
                INSERT INTO encomendas (
                    cliente_id,
                    produto_id,
                    quantidade,
                    peso,
                    sabor,
                    recheio,
                    decoracao,
                    mensagem_bolo,
                    observacoes,
                    data_retirada,
                    hora_retirada,
                    valor_total_centavos,
                    status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(

                cliente_id,
                primeiroItem.produto_id,
                primeiroItem.quantidade,
                primeiroItem.peso,
                primeiroItem.sabor,
                primeiroItem.recheio,
                primeiroItem.decoracao,
                primeiroItem.mensagem_bolo,
                primeiroItem.observacoes,
                data_retirada,
                hora_retirada,
                valorTotal,
                'Pendente'

            );

            const encomendaId = Number(
                registro.lastInsertRowid
            );

            // Cadastrar todos os produtos

            inserirItens(encomendaId, itens);

            // Registrar histórico

            registrarHistorico(
                req,
                'Cadastro de encomenda',
                'Encomendas',
                encomendaId,
                `Encomenda com ${itens.length} item(ns); ` +
                `Produtos: ${itens.map(i => i.produto).join(', ')}; ` +
                `Total: R$ ${(valorTotal / 100).toFixed(2)}`
            );

            return {

                id: encomendaId,

                total_itens: itens.length,

                valor_total: valorTotal / 100,

                entrada_minima:
                    Math.ceil(valorTotal / 2) / 100

            };

        });

        return res.status(201).json({

            mensagem: 'Encomenda cadastrada com sucesso!',

            ...resultado

        });

    } catch (erro) {

        return tratarErro(
            res,
            erro,
            'Erro ao cadastrar encomenda'
        );

    }

}

// ========================================
// ATUALIZAR STATUS
// ========================================

function atualizarStatus(req, res) {

    try {

        const id = Number(req.params.id);

        const { status } = req.body || {};

        validarId(id);

        executarTransacao(() => {

            const encomenda = db.prepare(`
                SELECT *
                FROM encomendas
                WHERE id = ?
            `).get(id);

            if (!encomenda) {

                falhar(404, 'Encomenda não encontrada');

            }

            const transicoes = {

                'Confirmado': ['Em produção'],

                'Em produção': ['Pronto'],

                'Pronto': ['Entregue']

            };

            const permitidos =
                transicoes[encomenda.status] || [];

            if (!permitidos.includes(status)) {

                falhar(
                    400,
                    'Alteração de status não permitida'
                );

            }

            // Impedir entrega com saldo pendente

            if (status === 'Entregue') {

                const pagamento =
                    consultarPagamentos(id);

                if (
                    pagamento.total_pago <
                    encomenda.valor_total_centavos
                ) {

                    falhar(
                        400,
                        'A encomenda possui saldo pendente'
                    );

                }

            }

            const operacoes = {

                'Em produção': 'Início da produção',

                'Pronto': 'Finalização da produção',

                'Entregue': 'Entrega da encomenda'

            };

            const registro = db.prepare(`
                UPDATE encomendas
                SET status = ?
                WHERE id = ?
                AND status = ?
            `).run(
                status,
                id,
                encomenda.status
            );

            if (registro.changes === 0) {

                falhar(
                    409,
                    'Encomenda alterada. Atualize a página.'
                );

            }

            registrarHistorico(
                req,
                operacoes[status],
                'Encomendas',
                id,
                `${encomenda.status} -> ${status}`
            );

        });

        return res.json({

            mensagem: 'Status atualizado com sucesso!',

            id,

            status

        });

    } catch (erro) {

        return tratarErro(
            res,
            erro,
            'Erro ao atualizar encomenda'
        );

    }

}

// ========================================
// CANCELAR ENCOMENDA
// SOMENTE ADMINISTRADOR
// ========================================

function cancelarEncomenda(req, res) {

    try {

        if (
            req.session?.usuario?.perfil !==
            'Administrador'
        ) {

            falhar(
                403,
                'Somente o administrador pode cancelar encomendas'
            );

        }

        const id = Number(req.params.id);

        validarId(id);

        executarTransacao(() => {

            const encomenda = db.prepare(`
                SELECT *
                FROM encomendas
                WHERE id = ?
            `).get(id);

            if (!encomenda) {

                falhar(404, 'Encomenda não encontrada');

            }

            const permitidos = [
                'Pendente',
                'Confirmado'
            ];

            if (!permitidos.includes(encomenda.status)) {

                falhar(
                    400,
                    'Esta encomenda não pode ser cancelada'
                );

            }

            const pagamento = consultarPagamentos(id);

            if (pagamento.total_pago > 0) {

                falhar(
                    400,
                    'Existem pagamentos registrados. ' +
                    'É necessário tratar o estorno antes do cancelamento.'
                );

            }

            const registro = db.prepare(`
                UPDATE encomendas
                SET status = 'Cancelado'
                WHERE id = ?
                AND status = ?
            `).run(
                id,
                encomenda.status
            );

            if (registro.changes === 0) {

                falhar(
                    409,
                    'Encomenda alterada. Atualize a página.'
                );

            }

            registrarHistorico(
                req,
                'Cancelamento de encomenda',
                'Encomendas',
                id,
                `Status anterior: ${encomenda.status}`
            );

        });

        return res.json({

            mensagem: 'Encomenda cancelada com sucesso!'

        });

    } catch (erro) {

        return tratarErro(
            res,
            erro,
            'Erro ao cancelar encomenda'
        );

    }

}

// ========================================
// EDITAR ENCOMENDA
// ========================================

function editarEncomenda(req, res) {

    try {

        const id = Number(req.params.id);

        validarId(id);

        const dados = req.body || {};

        const {
            data_retirada,
            hora_retirada
        } = dados;

        if (!validarDataHorario(
            data_retirada,
            hora_retirada
        )) {

            falhar(400, 'Data ou horário inválido');

        }

        const resultado = executarTransacao(() => {

            const encomenda = db.prepare(`
                SELECT *
                FROM encomendas
                WHERE id = ?
            `).get(id);

            if (!encomenda) {

                falhar(404, 'Encomenda não encontrada');

            }

            const statusEditaveis = [

                'Pendente',

                'Confirmado',

                'Em produção'

            ];

            if (!statusEditaveis.includes(
                encomenda.status
            )) {

                falhar(
                    400,
                    'Esta encomenda não pode ser editada'
                );

            }

            const itensAnteriores = consultarItens(id);

            let itensRecebidos;

            // Compatibilidade com edição antiga

            if (dados.itens !== undefined) {

                itensRecebidos = dados.itens;

            } else {

                if (itensAnteriores.length !== 1) {

                    falhar(
                        400,
                        'Utilize o formulário de edição com múltiplos produtos'
                    );

                }

                itensRecebidos = [{

                    ...dados,

                    produto_id: itensAnteriores[0].produto_id

                }];

            }

            const itens = validarItens(
                itensRecebidos
            );

            const novoValor = calcularTotal(itens);

            const pagamento = consultarPagamentos(id);

            // Impedir valor inferior ao recebido

            if (novoValor < pagamento.total_pago) {

                falhar(
                    400,
                    'O novo valor é inferior ao total já recebido'
                );

            }

            const entradaMinima = Math.ceil(
                novoValor / 2
            );

            let novoStatus = encomenda.status;

            if (
                encomenda.status === 'Em produção' &&
                pagamento.total_pago < entradaMinima
            ) {

                falhar(
                    400,
                    'A alteração exige uma entrada maior. ' +
                    'Revise o valor antes de continuar.'
                );

            }

            if (encomenda.status !== 'Em produção') {

                novoStatus =
                    pagamento.total_pago >= entradaMinima
                        ? 'Confirmado'
                        : 'Pendente';

            }

            const primeiroItem = itens[0];

            // Atualizar encomenda principal

            const registro = db.prepare(`
                UPDATE encomendas
                SET
                    produto_id = ?,
                    quantidade = ?,
                    peso = ?,
                    sabor = ?,
                    recheio = ?,
                    decoracao = ?,
                    mensagem_bolo = ?,
                    observacoes = ?,
                    data_retirada = ?,
                    hora_retirada = ?,
                    valor_total_centavos = ?,
                    status = ?
                WHERE id = ?
                AND status = ?
            `).run(

                primeiroItem.produto_id,
                primeiroItem.quantidade,
                primeiroItem.peso,
                primeiroItem.sabor,
                primeiroItem.recheio,
                primeiroItem.decoracao,
                primeiroItem.mensagem_bolo,
                primeiroItem.observacoes,
                data_retirada,
                hora_retirada,
                novoValor,
                novoStatus,
                id,
                encomenda.status

            );

            if (registro.changes === 0) {

                falhar(
                    409,
                    'Encomenda alterada. Atualize a página.'
                );

            }

            // Substituir itens antigos

            db.prepare(`
                DELETE FROM itens_encomenda
                WHERE encomenda_id = ?
            `).run(id);

            // Inserir itens atualizados

            inserirItens(id, itens);

            // Registrar histórico

            registrarHistorico(
                req,
                'Edição de encomenda',
                'Encomendas',
                id,
                `Itens anteriores: ${itensAnteriores.length}; ` +
                `Novos itens: ${itens.length}; ` +
                `Valor anterior: R$ ${(encomenda.valor_total_centavos / 100).toFixed(2)}; ` +
                `Novo valor: R$ ${(novoValor / 100).toFixed(2)}; ` +
                `Status: ${encomenda.status} -> ${novoStatus}`
            );

            return {

                id,

                status: novoStatus,

                total_itens: itens.length,

                valor_total: novoValor / 100,

                total_pago: pagamento.total_pago / 100,

                saldo_restante:
                    (novoValor - pagamento.total_pago) / 100

            };

        });

        return res.json({

            mensagem: 'Encomenda atualizada com sucesso!',

            ...resultado

        });

    } catch (erro) {

        return tratarErro(
            res,
            erro,
            'Erro ao editar encomenda'
        );

    }

}

// ========================================
// EXPORTAR FUNÇÕES
// ========================================

module.exports = {

    listarEncomendas,

    buscarEncomenda,

    cadastrarEncomenda,

    atualizarStatus,

    cancelarEncomenda,

    editarEncomenda

};