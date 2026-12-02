const db = require('../database/database');

const bcrypt = require('bcryptjs');

const crypto = require('node:crypto');

// ========================================
// IDENTIFICADOR DE SEGURANÇA
// ========================================

function gerarVersaoSenha(hash) {

    return crypto
        .createHash('sha256')
        .update(hash)
        .digest('hex');

}

// ========================================
// AUTENTICAR USUÁRIO
// ========================================

async function login(req, res) {

    try {

        const { usuario, senha } = req.body || {};

        if (

            typeof usuario !== 'string' ||
            typeof senha !== 'string' ||
            !usuario.trim() ||
            !senha ||
            usuario.length > 100 ||
            Buffer.byteLength(senha, 'utf8') > 72

        ) {

            return res.status(400).json({

                erro: 'Informe credenciais válidas'

            });

        }

        const funcionario = db.prepare(`
            SELECT *
            FROM usuarios
            WHERE usuario = ?
            AND ativo = 1
        `).get(usuario.trim());

        if (!funcionario) {

            return res.status(401).json({

                erro: 'Usuário ou senha inválidos'

            });

        }

        const senhaValida = await bcrypt.compare(

            senha,

            funcionario.senha_hash

        );

        if (!senhaValida) {

            return res.status(401).json({

                erro: 'Usuário ou senha inválidos'

            });

        }

        // Renovar identificador da sessão

        req.session.regenerate(erro => {

            if (erro) {

                return res.status(500).json({

                    erro: 'Erro ao iniciar sessão'

                });

            }

            req.session.usuario = {

                id: funcionario.id,

                nome: funcionario.nome,

                usuario: funcionario.usuario,

                perfil: funcionario.perfil

            };

            // Controle de alteração de senha

            req.session.versaoSenha =
                gerarVersaoSenha(
                    funcionario.senha_hash
                );

            // Salvar sessão no SQLite

            req.session.save(erro => {

                if (erro) {

                    return res.status(500).json({

                        erro: 'Erro ao salvar sessão'

                    });

                }

                return res.json({

                    mensagem:
                        'Login realizado com sucesso!',

                    usuario: req.session.usuario

                });

            });

        });

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({

            erro: 'Erro interno de autenticação'

        });

    }

}

// ========================================
// CONSULTAR SESSÃO
// ========================================

function sessao(req, res) {

    if (!req.session?.usuario) {

        return res.status(401).json({

            autenticado: false

        });

    }

    return res.json({

        autenticado: true,

        usuario: req.session.usuario

    });

}

// ========================================
// ENCERRAR SESSÃO
// ========================================

function logout(req, res) {

    req.session.destroy(erro => {

        if (erro) {

            return res.status(500).json({

                erro: 'Erro ao encerrar sessão'

            });

        }

        res.clearCookie('eldorado.portfolio.sid', {

            path: '/',

            httpOnly: true,

            sameSite: 'lax',

            secure: false

        });

        return res.json({

            mensagem:
                'Sessão encerrada com sucesso!'

        });

    });

}

module.exports = {

    login,

    sessao,

    logout

};
