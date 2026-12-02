const db = require('../database/database');

// Listar histórico de operações

function listarHistorico(req, res) {

    try {

        const historico = db.prepare(`
            SELECT *
            FROM historico_operacoes
            ORDER BY id DESC
            LIMIT 500
        `).all();

        return res.json(historico);

    } catch (erro) {

        console.error(erro);

        return res.status(500).json({
            erro: 'Erro ao consultar histórico'
        });

    }

}

module.exports = {
    listarHistorico
};
