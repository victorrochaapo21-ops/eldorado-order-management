const db = require('../database/database');
const bcrypt = require('bcryptjs');

const perfisPermitidos = [
    'Administrador',
    'Atendente',
    'Producao'
];

// Validar senha

function senhaValida(senha) {

    return (
        typeof senha === 'string' &&
        senha.length >= 8 &&
        Buffer.byteLength(senha, 'utf8') <= 72
    );

}

// Listar funcionários

function listarUsuarios(req, res) {

    try {

        const usuarios = db.prepare(`
            SELECT
                id,
                nome,
                usuario,
                perfil,
                ativo,
                data_cadastro
            FROM usuarios
            ORDER BY nome ASC
        `).all();

        return res.json(usuarios);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao listar funcionários'
        });

    }

}

// Buscar funcionário

function buscarUsuario(req, res) {

    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {

        return res.status(400).json({
            erro: 'ID inválido'
        });

    }

    const funcionario = db.prepare(`
        SELECT
            id,
            nome,
            usuario,
            perfil,
            ativo,
            data_cadastro
        FROM usuarios
        WHERE id = ?
    `).get(id);

    if (!funcionario) {

        return res.status(404).json({
            erro: 'Funcionário não encontrado'
        });

    }

    return res.json(funcionario);

}

// Cadastrar funcionário

async function cadastrarUsuario(req, res) {

    try {

        const {
            nome,
            usuario,
            senha,
            perfil
        } = req.body || {};

        if (
            typeof nome !== 'string' ||
            !nome.trim() ||
            nome.length > 150 ||
            typeof usuario !== 'string' ||
            !/^[a-zA-Z0-9._-]{3,50}$/.test(usuario) ||
            !senhaValida(senha) ||
            !perfisPermitidos.includes(perfil)
        ) {

            return res.status(400).json({
                erro: 'Informe dados válidos e uma senha com pelo menos 12 caracteres'
            });

        }

        const login = usuario.toLowerCase();

        const senhaHash = await bcrypt.hash(senha, 12);

        const resultado = db.prepare(`
            INSERT INTO usuarios (
                nome,
                usuario,
                senha_hash,
                perfil,
                ativo
            )
            VALUES (?, ?, ?, ?, 1)
        `).run(
            nome.trim(),
            login,
            senhaHash,
            perfil
        );

        return res.status(201).json({
            mensagem: 'Funcionário cadastrado com sucesso!',
            id: Number(resultado.lastInsertRowid)
        });

    } catch (erro) {

        if (
            String(erro.message).includes(
                'UNIQUE constraint failed'
            )
        ) {

            return res.status(409).json({
                erro: 'Este usuário já está cadastrado'
            });

        }

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao cadastrar funcionário'
        });

    }

}

// Editar funcionário

function editarUsuario(req, res) {

    try {

        const id = Number(req.params.id);

        const {
            nome,
            perfil
        } = req.body || {};

        if (
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            typeof nome !== 'string' ||
            !nome.trim() ||
            nome.length > 150 ||
            !perfisPermitidos.includes(perfil)
        ) {

            return res.status(400).json({
                erro: 'Dados inválidos'
            });

        }

        const funcionario = db.prepare(`
            SELECT id, perfil
            FROM usuarios
            WHERE id = ?
        `).get(id);

        if (!funcionario) {

            return res.status(404).json({
                erro: 'Funcionário não encontrado'
            });

        }

        // Impedir que o administrador altere
        // o próprio nível de acesso

        if (
            id === req.session.usuario.id &&
            perfil !== funcionario.perfil
        ) {

            return res.status(400).json({
                erro: 'Você não pode alterar seu próprio perfil'
            });

        }

        db.prepare(`
            UPDATE usuarios
            SET nome = ?,
                perfil = ?
            WHERE id = ?
        `).run(
            nome.trim(),
            perfil,
            id
        );

        return res.json({
            mensagem: 'Funcionário atualizado com sucesso!'
        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao editar funcionário'
        });

    }

}

// Ativar ou desativar funcionário

function alterarAtivo(req, res) {

    try {

        const id = Number(req.params.id);

        const { ativo } = req.body || {};

        if (
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            typeof ativo !== 'boolean'
        ) {

            return res.status(400).json({
                erro: 'Dados inválidos'
            });

        }

        if (
            id === req.session.usuario.id &&
            !ativo
        ) {

            return res.status(400).json({
                erro: 'Você não pode desativar sua própria conta'
            });

        }

        const resultado = db.prepare(`
            UPDATE usuarios
            SET ativo = ?
            WHERE id = ?
        `).run(ativo ? 1 : 0, id);

        if (resultado.changes === 0) {

            return res.status(404).json({
                erro: 'Funcionário não encontrado'
            });

        }

        return res.json({
            mensagem: ativo
                ? 'Funcionário ativado!'
                : 'Funcionário desativado!'
        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao alterar funcionário'
        });

    }

}

// Redefinir senha

async function redefinirSenha(req, res) {

    try {

        const id = Number(req.params.id);

        const { senha } = req.body || {};

        if (
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            !senhaValida(senha)
        ) {

            return res.status(400).json({
                erro: 'Informe uma senha válida com pelo menos 12 caracteres'
            });

        }

        const senhaHash = await bcrypt.hash(senha, 12);

        const resultado = db.prepare(`
            UPDATE usuarios
            SET senha_hash = ?
            WHERE id = ?
        `).run(senhaHash, id);

        if (resultado.changes === 0) {

            return res.status(404).json({
                erro: 'Funcionário não encontrado'
            });

        }

        return res.json({
            mensagem: 'Senha redefinida com sucesso!'
        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao redefinir senha'
        });

    }

}

module.exports = {
    listarUsuarios,
    buscarUsuario,
    cadastrarUsuario,
    editarUsuario,
    alterarAtivo,
    redefinirSenha
};