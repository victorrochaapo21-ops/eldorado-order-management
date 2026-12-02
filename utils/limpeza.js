
const db = require('../database/database');
const executarTransacao = require('./transacao');
const registrarHistorico = require('./historico');
const { validarBanco } = require('./integridade');

function limparDadosTeste(req) {

    return executarTransacao(() => {

        const usuario = req.session?.usuario;

        if (
            !usuario ||
            usuario.perfil !== 'Administrador'
        ) {
            throw new Error(
                'Operação exclusiva do administrador.'
            );
        }

        const administrador = db.prepare(`
            SELECT id
            FROM usuarios
            WHERE id = ?
            AND ativo = 1
            AND perfil = 'Administrador'
        `).get(usuario.id);

        if (!administrador) {
            throw new Error(
                'Administrador sem autorização.'
            );
        }

        const configuracao = db.prepare(`
            SELECT valor
            FROM configuracoes
            WHERE chave = ?
        `).get('modo_sistema');

        if (configuracao?.valor !== 'teste') {
            throw new Error(
                'Limpeza bloqueada fora do modo de teste.'
            );
        }

        // Contar registros

        const encomendas = db.prepare(`
            SELECT COUNT(*) AS total
            FROM encomendas
        `).get().total;

        const itens = db.prepare(`
            SELECT COUNT(*) AS total
            FROM itens_encomenda
        `).get().total;

        const pagamentos = db.prepare(`
            SELECT COUNT(*) AS total
            FROM pagamentos
        `).get().total;

        const historico = db.prepare(`
            SELECT COUNT(*) AS total
            FROM historico_operacoes
        `).get().total;

        // Excluir dados de teste

        db.exec(`
            DELETE FROM pagamentos;
            DELETE FROM itens_encomenda;
            DELETE FROM encomendas;
            DELETE FROM historico_operacoes;
        `);

        // Reiniciar numeração

        db.exec(`
            DELETE FROM sqlite_sequence
            WHERE name IN (
                'pagamentos',
                'itens_encomenda',
                'encomendas',
                'historico_operacoes'
            );
        `);

        // Validar banco

        validarBanco(db);

        // Registrar operação administrativa

        registrarHistorico(
            req,
            'Limpeza de dados de teste',
            'Configurações',
            null,
            `Encomendas excluídas: ${encomendas}; ` +
            `Itens excluídos: ${itens}; ` +
            `Pagamentos excluídos: ${pagamentos}; ` +
            `Históricos excluídos: ${historico}`
        );

        return {
            encomendas_excluidas: encomendas,
            itens_excluidos: itens,
            pagamentos_excluidos: pagamentos,
            historicos_excluidos: historico
        };

    });

}

module.exports = limparDadosTeste;
