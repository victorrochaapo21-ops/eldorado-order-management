const db = require('../database/database');
const registrarHistorico = require('../utils/historico');
const executarTransacao = require('../utils/transacao');

// ========================================
// LISTAR CLIENTES
// ========================================

function listarClientes(req, res) {

    try {

        const clientes = db.prepare(`
            SELECT * FROM clientes
            ORDER BY nome ASC
        `).all();

        return res.json(clientes);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao listar clientes'
        });

    }
}

// ========================================
// BUSCAR CLIENTE PELO ID
// ========================================

function buscarCliente(req, res) {

    try {

        const { id } = req.params;

        const cliente = db.prepare(`
            SELECT * FROM clientes
            WHERE id = ?
        `).get(id);

        if (!cliente) {
            return res.status(404).json({
                erro: 'Cliente não encontrado'
            });
        }

        return res.json(cliente);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao buscar cliente'
        });

    }
}

// ========================================
// CADASTRAR CLIENTE
// ========================================

function cadastrarCliente(req, res) {

    try {

        const { nome, telefone } = req.body || {};

        if (
            typeof nome !== 'string' ||
            !nome.trim()
        ) {
            return res.status(400).json({
                erro: 'O nome do cliente é obrigatório'
            });
        }

        if (
            telefone != null &&
            typeof telefone !== 'string'
        ) {
            return res.status(400).json({
                erro: 'Telefone inválido'
            });
        }

        const resultado = executarTransacao(() => {

            const registro = db.prepare(`
                INSERT INTO clientes (
                    nome,
                    telefone
                )
                VALUES (?, ?)
            `).run(
                nome.trim(),
                telefone?.trim() || null
            );

            const clienteId = Number(
                registro.lastInsertRowid
            );

            // Registrar histórico

            registrarHistorico(
                req,
                'Cadastro de cliente',
                'Clientes',
                clienteId,
                `Cliente cadastrado: ${nome.trim()}`
            );

            return clienteId;

        });

        return res.status(201).json({
            mensagem: 'Cliente cadastrado com sucesso!',
            id: resultado
        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao cadastrar cliente'
        });

    }
}

// ========================================
// ATUALIZAR CLIENTE
// ========================================

function atualizarCliente(req, res) {

    try {

        const id = Number(req.params.id);

        const { nome, telefone } = req.body || {};

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: 'ID inválido'
            });
        }

        if (
            typeof nome !== 'string' ||
            !nome.trim()
        ) {
            return res.status(400).json({
                erro: 'O nome do cliente é obrigatório'
            });
        }

        if (
            telefone != null &&
            typeof telefone !== 'string'
        ) {
            return res.status(400).json({
                erro: 'Telefone inválido'
            });
        }

        const resultado = executarTransacao(() => {

            const cliente = db.prepare(`
                SELECT * FROM clientes
                WHERE id = ?
            `).get(id);

            if (!cliente) {
                return null;
            }

            const novoNome = nome.trim();

            const novoTelefone =
                telefone?.trim() || null;

            const registro = db.prepare(`
                UPDATE clientes
                SET nome = ?, telefone = ?
                WHERE id = ?
            `).run(
                novoNome,
                novoTelefone,
                id
            );

            if (registro.changes > 0) {

                const alteracoes = [];

                if (cliente.nome !== novoNome) {

                    alteracoes.push(
                        `Nome anterior: ${cliente.nome}; ` +
                        `Novo nome: ${novoNome}`
                    );

                }

                if (
                    (cliente.telefone || null) !==
                    novoTelefone
                ) {

                    alteracoes.push(
                        'Telefone atualizado'
                    );

                }

                registrarHistorico(
                    req,
                    'Atualização de cliente',
                    'Clientes',
                    id,
                    alteracoes.length > 0
                        ? alteracoes.join('; ')
                        : 'Cadastro salvo sem alterações nos dados'
                );

            }

            return registro;

        });

        if (!resultado || resultado.changes === 0) {
            return res.status(404).json({
                erro: 'Cliente não encontrado'
            });
        }

        return res.json({
            mensagem: 'Cliente atualizado com sucesso!'
        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao atualizar cliente'
        });

    }
}

// ========================================
// EXCLUIR CLIENTE
// ========================================

function excluirCliente(req, res) {

    try {

        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: 'ID inválido'
            });
        }

        const resultado = executarTransacao(() => {

            const cliente = db.prepare(`
                SELECT * FROM clientes
                WHERE id = ?
            `).get(id);

            if (!cliente) {

                return {
                    codigo: 404,
                    dados: {
                        erro: 'Cliente não encontrado'
                    }
                };

            }

            // Verificar encomendas vinculadas

            const encomenda = db.prepare(`
                SELECT id FROM encomendas
                WHERE cliente_id = ?
                LIMIT 1
            `).get(id);

            if (encomenda) {

                return {
                    codigo: 409,
                    dados: {
                        erro: 'Cliente possui encomendas vinculadas'
                    }
                };

            }

            const registro = db.prepare(`
                DELETE FROM clientes
                WHERE id = ?
            `).run(id);

            if (registro.changes === 0) {

                return {
                    codigo: 404,
                    dados: {
                        erro: 'Cliente não encontrado'
                    }
                };

            }

            // Registrar exclusão no histórico

            registrarHistorico(
                req,
                'Exclusão de cliente',
                'Clientes',
                id,
                `Cliente excluído: ${cliente.nome}`
            );

            return {
                codigo: 200,
                dados: {
                    mensagem: 'Cliente excluído com sucesso!'
                }
            };

        });

        return res.status(
            resultado.codigo
        ).json(resultado.dados);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao excluir cliente'
        });

    }
}

// ========================================
// EXPORTAR FUNÇÕES
// ========================================

module.exports = {
    listarClientes,
    buscarCliente,
    cadastrarCliente,
    atualizarCliente,
    excluirCliente
};
