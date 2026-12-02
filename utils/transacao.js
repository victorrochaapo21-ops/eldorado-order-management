const db = require('../database/database');

function executarTransacao(operacao) {

    db.exec('BEGIN IMMEDIATE');

    try {

        const resultado = operacao();

        db.exec('COMMIT');

        return resultado;

    } catch (erro) {

        db.exec('ROLLBACK');

        throw erro;

    }

}

module.exports = executarTransacao;
