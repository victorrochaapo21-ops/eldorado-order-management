const db = require('../database/database');

function registrarHistorico(
    req,
    operacao,
    modulo,
    registroId = null,
    descricao = ''
) {

    const usuario = req.session?.usuario;

    if (!usuario) {
        throw new Error('Usuário não autenticado');
    }

    db.prepare(`
        INSERT INTO historico_operacoes (
            usuario_id,
            funcionario,
            operacao,
            modulo,
            registro_id,
            descricao
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `).run(
        usuario.id,
        usuario.nome,
        operacao,
        modulo,
        registroId,
        descricao
    );

}

module.exports = registrarHistorico;
