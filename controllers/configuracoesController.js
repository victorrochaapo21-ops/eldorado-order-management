const db = require('../database/database');

const bcrypt = require('bcryptjs');

const { realizarBackup } = require('../utils/backup');

const registrarHistorico = require('../utils/historico');

const limparDadosTeste = require('../utils/limpeza');

const executarTransacao = require('../utils/transacao');

let limpezaEmAndamento = false;

// ========================================
// CONTAR REGISTROS
// ========================================

function contarRegistros(tabela) {

    const tabelasPermitidas = [
        'clientes',
        'produtos',
        'encomendas',
        'pagamentos',
        'usuarios',
        'historico_operacoes'
    ];

    if (!tabelasPermitidas.includes(tabela)) {

        throw new Error('Tabela inválida');

    }

    return db.prepare(`
        SELECT COUNT(*) AS total
        FROM ${tabela}
    `).get().total;

}

// ========================================
// CONSULTAR CONFIGURAÇÕES
// ========================================

function consultarConfiguracoes(req, res) {

    try {

        const configuracao = db.prepare(`
            SELECT valor
            FROM configuracoes
            WHERE chave = ?
        `).get('modo_sistema');

        const modo =
            configuracao?.valor || 'desconhecido';

        return res.json({

            sistema: 'Panificadora Eldorado',

            modo_sistema: modo,

            limpeza_permitida: modo === 'teste',

            banco_de_dados: 'Conectado',

            registros: {

                clientes: contarRegistros('clientes'),

                produtos: contarRegistros('produtos'),

                encomendas: contarRegistros('encomendas'),

                pagamentos: contarRegistros('pagamentos'),

                funcionarios: contarRegistros('usuarios'),

                historico: contarRegistros(
                    'historico_operacoes'
                )

            }

        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao consultar configurações'
        });

    }

}

// ========================================
// REALIZAR BACKUP MANUAL
// ========================================

async function criarBackup(req, res) {

    try {

        await realizarBackup();

        registrarHistorico(
            req,
            'Backup manual',
            'Configurações',
            null,
            'Backup solicitado pelo administrador.'
        );

        return res.json({
            mensagem: 'Backup realizado com sucesso!'
        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Não foi possível concluir o backup.'
        });

    }

}

// ========================================
// LIMPAR DADOS DE TESTE
// ========================================

async function limparTestes(req, res) {

    if (limpezaEmAndamento) {

        return res.status(409).json({
            erro: 'Já existe uma limpeza em andamento.'
        });

    }

    limpezaEmAndamento = true;

    try {

        const { senha, confirmacao } = req.body || {};

        // Verificar perfil

        if (
            req.session?.usuario?.perfil !==
            'Administrador'
        ) {

            return res.status(403).json({
                erro: 'Acesso não autorizado.'
            });

        }

        // Verificar modo do sistema

        const configuracao = db.prepare(`
            SELECT valor
            FROM configuracoes
            WHERE chave = ?
        `).get('modo_sistema');

        if (configuracao?.valor !== 'teste') {

            return res.status(403).json({
                erro: 'Limpeza bloqueada em modo de produção.'
            });

        }

        // Validar confirmação

        if (confirmacao !== 'LIMPAR TESTES') {

            return res.status(400).json({
                erro: 'Confirmação inválida.'
            });

        }

        // Validar senha

        if (
            typeof senha !== 'string' ||
            !senha ||
            Buffer.byteLength(senha, 'utf8') > 72
        ) {

            return res.status(400).json({
                erro: 'Informe uma senha válida.'
            });

        }

        // Buscar administrador

        const administrador = db.prepare(`
            SELECT *
            FROM usuarios
            WHERE id = ?
            AND ativo = 1
            AND perfil = 'Administrador'
        `).get(req.session.usuario.id);

        if (!administrador) {

            return res.status(403).json({
                erro: 'Administrador não autorizado.'
            });

        }

        const senhaValida = await bcrypt.compare(
            senha,
            administrador.senha_hash
        );

        if (!senhaValida) {

            return res.status(403).json({
                erro: 'Senha incorreta.'
            });

        }

        // Backup obrigatório

        await realizarBackup();

        // Conferir novamente a autorização

        const autorizado = db.prepare(`
            SELECT id
            FROM usuarios
            WHERE id = ?
            AND ativo = 1
            AND perfil = 'Administrador'
            AND senha_hash = ?
        `).get(
            administrador.id,
            administrador.senha_hash
        );

        if (!autorizado) {

            return res.status(403).json({
                erro: 'Autorização administrativa alterada.'
            });

        }

        // Executar limpeza

        const resultado = limparDadosTeste(req);

        return res.json({

            mensagem: 'Limpeza realizada com sucesso!',

            resultado

        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Não foi possível realizar a limpeza.'
        });

    } finally {

        limpezaEmAndamento = false;

    }

}

// ========================================
// EXPORTAR FUNÇÕES
// ========================================

// ========================================
// ATIVAR MODO DE PRODUÇÃO
// ========================================

async function ativarProducao(req, res) {

    if (limpezaEmAndamento) {

        return res.status(409).json({
            erro: 'Existe uma manutenção em andamento.'
        });

    }

    limpezaEmAndamento = true;

    try {

        const { senha, confirmacao } = req.body || {};

        // Verificar perfil administrativo

        if (
            req.session?.usuario?.perfil !==
            'Administrador'
        ) {

            return res.status(403).json({
                erro: 'Acesso não autorizado.'
            });

        }

        // Validar confirmação

        if (confirmacao !== 'ATIVAR PRODUCAO') {

            return res.status(400).json({
                erro: 'Confirmação inválida.'
            });

        }

        // Validar senha

        if (
            typeof senha !== 'string' ||
            !senha ||
            Buffer.byteLength(senha, 'utf8') > 72
        ) {

            return res.status(400).json({
                erro: 'Informe uma senha válida.'
            });

        }

        // Consultar administrador

        const administrador = db.prepare(`
            SELECT *
            FROM usuarios
            WHERE id = ?
            AND ativo = 1
            AND perfil = 'Administrador'
        `).get(req.session.usuario.id);

        if (!administrador) {

            return res.status(403).json({
                erro: 'Administrador não autorizado.'
            });

        }

        const senhaValida = await bcrypt.compare(
            senha,
            administrador.senha_hash
        );

        if (!senhaValida) {

            return res.status(403).json({
                erro: 'Senha incorreta.'
            });

        }

        // Executar alteração dentro de uma transação

        const resultado = executarTransacao(() => {

            // Conferir novamente a autorização

            const autorizado = db.prepare(`
                SELECT id
                FROM usuarios
                WHERE id = ?
                AND ativo = 1
                AND perfil = 'Administrador'
                AND senha_hash = ?
            `).get(
                administrador.id,
                administrador.senha_hash
            );

            if (!autorizado) {

                return {
                    codigo: 403,
                    dados: {
                        erro: 'Autorização alterada.'
                    }
                };

            }

            // Consultar modo atual

            const configuracao = db.prepare(`
                SELECT valor
                FROM configuracoes
                WHERE chave = ?
            `).get('modo_sistema');

            if (configuracao?.valor === 'producao') {

                return {
                    codigo: 409,
                    dados: {
                        erro: 'O sistema já está em produção.'
                    }
                };

            }

            if (configuracao?.valor !== 'teste') {

                return {
                    codigo: 409,
                    dados: {
                        erro: 'Modo do sistema inválido.'
                    }
                };

            }

            // Verificar dados de teste restantes

            const encomendas =
                contarRegistros('encomendas');

            const pagamentos =
                contarRegistros('pagamentos');

            if (encomendas > 0 || pagamentos > 0) {

                return {
                    codigo: 409,
                    dados: {
                        erro: 'Existem encomendas ou pagamentos. ' +
                              'Revise os registros antes da ativação.'
                    }
                };

            }

            // Ativar modo de produção

            db.prepare(`
                UPDATE configuracoes
                SET valor = ?,
                    data_atualizacao = CURRENT_TIMESTAMP
                WHERE chave = ?
            `).run(
                'producao',
                'modo_sistema'
            );

            // Registrar no histórico

            registrarHistorico(
                req,
                'Ativação do modo de produção',
                'Configurações',
                null,
                'Sistema ativado para uso empresarial. ' +
                'Limpeza geral bloqueada.'
            );

            return {
                codigo: 200,
                dados: {
                    mensagem: 'Modo de produção ativado!',
                    modo_sistema: 'producao',
                    limpeza_permitida: false
                }
            };

        });

        return res.status(
            resultado.codigo
        ).json(resultado.dados);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Não foi possível ativar a produção.'
        });

    } finally {

        limpezaEmAndamento = false;

    }

}

module.exports = {

    consultarConfiguracoes,
    criarBackup,
    limparTestes,
    ativarProducao

};