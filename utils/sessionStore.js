const session = require('express-session');
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

// ========================================
// BANCO DE DADOS DE SESSÕES
// ========================================

const dbSessoes = new DatabaseSync(
    path.join(
        __dirname,
        '..',
        'database',
        'sessoes.db'
    )
);

dbSessoes.exec('PRAGMA busy_timeout = 5000');

// Criar tabela de sessões

dbSessoes.exec(`
    CREATE TABLE IF NOT EXISTS sessoes (

        sid TEXT PRIMARY KEY,

        dados TEXT NOT NULL,

        expira_em INTEGER NOT NULL

    )
`);

dbSessoes.exec(`
    CREATE INDEX IF NOT EXISTS idx_sessoes_expiracao
    ON sessoes(expira_em)
`);

// ========================================
// ARMAZENAMENTO PERSONALIZADO
// ========================================

class SQLiteSessionStore extends session.Store {

    constructor(opcoes = {}) {

        super();

        this.duracao = opcoes.duracao ||
            8 * 60 * 60 * 1000;

        this.limparExpiradas();

        // Limpar sessões expiradas a cada 15 minutos

        this.intervalo = setInterval(() => {

            this.limparExpiradas();

        }, 15 * 60 * 1000);

        this.intervalo.unref();

    }

    // ====================================
    // CALCULAR EXPIRAÇÃO
    // ====================================

    obterExpiracao(sessao) {

        if (sessao.cookie?.expires) {

            const expiracao = new Date(
                sessao.cookie.expires
            ).getTime();

            if (Number.isFinite(expiracao)) {
                return expiracao;
            }

        }

        return Date.now() + this.duracao;

    }

    // ====================================
    // BUSCAR SESSÃO
    // ====================================

    get(sid, callback) {

        try {

            const registro = dbSessoes.prepare(`
                SELECT dados, expira_em
                FROM sessoes
                WHERE sid = ?
            `).get(sid);

            if (!registro) {

                return callback(null, null);

            }

            if (registro.expira_em <= Date.now()) {

                dbSessoes.prepare(`
                    DELETE FROM sessoes
                    WHERE sid = ?
                `).run(sid);

                return callback(null, null);

            }

            return callback(
                null,
                JSON.parse(registro.dados)
            );

        } catch (erro) {

            return callback(erro);

        }

    }

    // ====================================
    // SALVAR SESSÃO
    // ====================================

    set(sid, sessao, callback = () => {}) {

        try {

            const expiracao =
                this.obterExpiracao(sessao);

            dbSessoes.prepare(`
                INSERT INTO sessoes (
                    sid,
                    dados,
                    expira_em
                )
                VALUES (?, ?, ?)

                ON CONFLICT(sid)
                DO UPDATE SET
                    dados = excluded.dados,
                    expira_em = excluded.expira_em
            `).run(

                sid,

                JSON.stringify(sessao),

                expiracao

            );

        } catch (erro) {

            return callback(erro);

        }

        return callback(null);

    }

    // ====================================
    // EXCLUIR SESSÃO
    // ====================================

    destroy(sid, callback = () => {}) {

        try {

            dbSessoes.prepare(`
                DELETE FROM sessoes
                WHERE sid = ?
            `).run(sid);

        } catch (erro) {

            return callback(erro);

        }

        return callback(null);

    }

    // ====================================
    // RENOVAR EXPIRAÇÃO
    // ====================================

    touch(sid, sessao, callback = () => {}) {

        try {

            dbSessoes.prepare(`
                UPDATE sessoes
                SET expira_em = ?
                WHERE sid = ?
            `).run(

                this.obterExpiracao(sessao),

                sid

            );

        } catch (erro) {

            return callback(erro);

        }

        return callback(null);

    }

    // ====================================
    // LIMPAR SESSÕES EXPIRADAS
    // ====================================

    limparExpiradas() {

        try {

            const resultado = dbSessoes.prepare(`
                DELETE FROM sessoes
                WHERE expira_em <= ?
            `).run(Date.now());

            if (resultado.changes > 0) {

                console.log(
                    `[SESSÕES] ${resultado.changes} sessão(ões) expirada(s) removida(s).`
                );

            }

        } catch (erro) {

            console.error(
                '[SESSÕES] Erro na limpeza:',
                erro.message
            );

        }

    }

}

module.exports = SQLiteSessionStore;
