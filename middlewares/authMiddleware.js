const db = require('../database/database');

const crypto = require('node:crypto');

// ========================================
// INVALIDAR SESSÃO
// ========================================

function invalidarSessao(req, res, mensagem) {

    req.session.destroy(erro => {

        if (erro) {

            console.error(
                '[AUTH] Erro ao destruir sessão:',
                erro.message
            );

        }

        res.clearCookie('eldorado.sid', {

            path: '/',

            httpOnly: true,

            sameSite: 'lax',

            secure: false

        });

        return res.status(401).json({

            erro: mensagem

        });

    });

}

// ========================================
// VERIFICAR AUTENTICAÇÃO
// ========================================

function autenticar(req, res, next) {

    try {

        if (!req.session?.usuario) {

            return res.status(401).json({

                erro: 'Acesso não autenticado'

            });

        }

        const usuario = db.prepare(`
            SELECT
                id,
                nome,
                usuario,
                perfil,
                senha_hash
            FROM usuarios
            WHERE id = ?
            AND ativo = 1
        `).get(req.session.usuario.id);

        // Verificar se o funcionário continua ativo

        if (!usuario) {

            return invalidarSessao(

                req,

                res,

                'Usuário inativo ou inexistente'

            );

        }

        // Verificar alteração de senha

        const versaoAtual = crypto
            .createHash('sha256')
            .update(usuario.senha_hash)
            .digest('hex');

        if (
            req.session.versaoSenha !== versaoAtual
        ) {

            return invalidarSessao(

                req,

                res,

                'Credenciais alteradas. Realize o login novamente.'

            );

        }

        // Atualizar dados e permissões do funcionário

        req.session.usuario = {

            id: usuario.id,

            nome: usuario.nome,

            usuario: usuario.usuario,

            perfil: usuario.perfil

        };

        next();

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({

            erro: 'Erro ao verificar autenticação'

        });

    }

}

// ========================================
// VERIFICAR PERMISSÕES
// ========================================

function autorizar(...perfis) {

    return (req, res, next) => {

        if (!req.session?.usuario) {

            return res.status(401).json({

                erro: 'Acesso não autenticado'

            });

        }

        if (

            !perfis.includes(
                req.session.usuario.perfil
            )

        ) {

            return res.status(403).json({

                erro: 'Você não possui permissão'

            });

        }

        next();

    };

}

module.exports = {

    autenticar,

    autorizar

};
