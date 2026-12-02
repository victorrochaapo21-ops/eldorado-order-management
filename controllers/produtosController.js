const db = require('../database/database');
const registrarHistorico = require('../utils/historico');
const executarTransacao = require('../utils/transacao');

// ========================================
// VALIDAR PRODUTO
// ========================================

function validarProduto(nome, categoria, preco) {

    return (
        typeof nome === 'string' &&
        nome.trim().length > 0 &&
        typeof categoria === 'string' &&
        categoria.trim().length > 0 &&
        typeof preco === 'number' &&
        Number.isFinite(preco) &&
        preco >= 0 &&
        Number.isSafeInteger(
            Math.round(preco * 100)
        )
    );

}

// ========================================
// FORMATAR MOEDA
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
// LISTAR PRODUTOS
// ========================================

function listarProdutos(req, res) {

    try {

        const produtos = db.prepare(`
            SELECT
                id,
                nome,
                categoria,
                preco_centavos / 100.0 AS preco
            FROM produtos
            ORDER BY nome ASC
        `).all();

        return res.json(produtos);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao listar produtos'
        });

    }
}

// ========================================
// BUSCAR PRODUTO PELO ID
// ========================================

function buscarProduto(req, res) {

    try {

        const { id } = req.params;

        const produto = db.prepare(`
            SELECT
                id,
                nome,
                categoria,
                preco_centavos / 100.0 AS preco
            FROM produtos
            WHERE id = ?
        `).get(id);

        if (!produto) {
            return res.status(404).json({
                erro: 'Produto não encontrado'
            });
        }

        return res.json(produto);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao buscar produto'
        });

    }
}

// ========================================
// CADASTRAR PRODUTO
// ========================================

function cadastrarProduto(req, res) {

    try {

        const {
            nome,
            categoria,
            preco
        } = req.body || {};

        if (!validarProduto(
            nome,
            categoria,
            preco
        )) {
            return res.status(400).json({
                erro: 'Informe nome, categoria e preço válido'
            });
        }

        const precoCentavos = Math.round(
            preco * 100
        );

        const resultado = executarTransacao(() => {

            const registro = db.prepare(`
                INSERT INTO produtos (
                    nome,
                    categoria,
                    preco_centavos
                )
                VALUES (?, ?, ?)
            `).run(
                nome.trim(),
                categoria.trim(),
                precoCentavos
            );

            const produtoId = Number(
                registro.lastInsertRowid
            );

            // Registrar cadastro no histórico

            registrarHistorico(
                req,
                'Cadastro de produto',
                'Produtos',
                produtoId,
                `Produto: ${nome.trim()}; ` +
                `Categoria: ${categoria.trim()}; ` +
                `Preço: ${formatarMoeda(precoCentavos)}`
            );

            return produtoId;

        });

        return res.status(201).json({
            mensagem: 'Produto cadastrado com sucesso!',
            id: resultado
        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao cadastrar produto'
        });

    }
}

// ========================================
// ATUALIZAR PRODUTO
// ========================================

function atualizarProduto(req, res) {

    try {

        const id = Number(req.params.id);

        const {
            nome,
            categoria,
            preco
        } = req.body || {};

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: 'ID inválido'
            });
        }

        if (!validarProduto(
            nome,
            categoria,
            preco
        )) {
            return res.status(400).json({
                erro: 'Informe nome, categoria e preço válido'
            });
        }

        const precoCentavos = Math.round(
            preco * 100
        );

        const resultado = executarTransacao(() => {

            const produto = db.prepare(`
                SELECT * FROM produtos
                WHERE id = ?
            `).get(id);

            if (!produto) {
                return null;
            }

            const novoNome = nome.trim();

            const novaCategoria = categoria.trim();

            const registro = db.prepare(`
                UPDATE produtos
                SET
                    nome = ?,
                    categoria = ?,
                    preco_centavos = ?
                WHERE id = ?
            `).run(
                novoNome,
                novaCategoria,
                precoCentavos,
                id
            );

            if (registro.changes > 0) {

                const alteracoes = [];

                // Verificar alteração de nome

                if (produto.nome !== novoNome) {

                    alteracoes.push(
                        `Nome: ${produto.nome} -> ${novoNome}`
                    );

                }

                // Verificar alteração de categoria

                if (
                    produto.categoria !== novaCategoria
                ) {

                    alteracoes.push(
                        `Categoria: ${produto.categoria} ` +
                        `-> ${novaCategoria}`
                    );

                }

                // Verificar alteração de preço

                if (
                    produto.preco_centavos !==
                    precoCentavos
                ) {

                    alteracoes.push(
                        `Preço anterior: ` +
                        `${formatarMoeda(produto.preco_centavos)}; ` +
                        `Novo preço: ` +
                        `${formatarMoeda(precoCentavos)}`
                    );

                }

                // Registrar atualização no histórico

                registrarHistorico(
                    req,
                    'Atualização de produto',
                    'Produtos',
                    id,
                    `Produto: ${novoNome}; ` +
                    (
                        alteracoes.length > 0
                            ? alteracoes.join('; ')
                            : 'Cadastro salvo sem alterações nos dados'
                    )
                );

            }

            return registro;

        });

        if (!resultado || resultado.changes === 0) {
            return res.status(404).json({
                erro: 'Produto não encontrado'
            });
        }

        return res.json({
            mensagem: 'Produto atualizado com sucesso!'
        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao atualizar produto'
        });

    }
}

// ========================================
// EXCLUIR PRODUTO
// ========================================

function excluirProduto(req, res) {

    try {

        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: 'ID inválido'
            });
        }

        const resultado = executarTransacao(() => {

            const produto = db.prepare(`
                SELECT * FROM produtos
                WHERE id = ?
            `).get(id);

            if (!produto) {

                return {
                    codigo: 404,
                    dados: {
                        erro: 'Produto não encontrado'
                    }
                };

            }

            // Verificar encomendas vinculadas

            const encomenda = db.prepare(`
                SELECT id FROM encomendas
                WHERE produto_id = ?
                LIMIT 1
            `).get(id);

            if (encomenda) {

                return {
                    codigo: 409,
                    dados: {
                        erro: 'Produto possui encomendas vinculadas'
                    }
                };

            }

            const registro = db.prepare(`
                DELETE FROM produtos
                WHERE id = ?
            `).run(id);

            if (registro.changes === 0) {

                return {
                    codigo: 404,
                    dados: {
                        erro: 'Produto não encontrado'
                    }
                };

            }

            // Registrar exclusão no histórico

            registrarHistorico(
                req,
                'Exclusão de produto',
                'Produtos',
                id,
                `Produto excluído: ${produto.nome}; ` +
                `Categoria: ${produto.categoria}; ` +
                `Preço: ${formatarMoeda(produto.preco_centavos)}`
            );

            return {
                codigo: 200,
                dados: {
                    mensagem: 'Produto excluído com sucesso!'
                }
            };

        });

        return res.status(
            resultado.codigo
        ).json(resultado.dados);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao excluir produto'
        });

    }
}

// ========================================
// EXPORTAR FUNÇÕES
// ========================================

module.exports = {
    listarProdutos,
    buscarProduto,
    cadastrarProduto,
    atualizarProduto,
    excluirProduto
};
