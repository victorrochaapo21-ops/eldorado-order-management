
const TABELAS_OBRIGATORIAS = [
    'clientes',
    'produtos',
    'encomendas',
    'itens_encomenda',
    'pagamentos',
    'usuarios',
    'historico_operacoes',
    'configuracoes'
];

function validarBanco(banco) {

    // ========================================
    // INTEGRIDADE FÍSICA
    // ========================================

    const integridade = banco.prepare(`
        PRAGMA integrity_check
    `).all();

    if (
        integridade.length !== 1 ||
        Object.values(integridade[0])[0] !== 'ok'
    ) {

        throw new Error(
            'Falha na integridade do banco de dados.'
        );

    }

    // ========================================
    // RELACIONAMENTOS
    // ========================================

    const referencias = banco.prepare(`
        PRAGMA foreign_key_check
    `).all();

    if (referencias.length > 0) {

        throw new Error(
            'Foram encontrados relacionamentos inválidos.'
        );

    }

    // ========================================
    // VERIFICAR TABELAS
    // ========================================

    const registros = TABELAS_OBRIGATORIAS.map(tabela => {

        const existe = banco.prepare(`
            SELECT name
            FROM sqlite_master
            WHERE type = 'table'
            AND name = ?
        `).get(tabela);

        if (!existe) {

            throw new Error(
                `Tabela obrigatória ausente: ${tabela}`
            );

        }

        const quantidade = banco.prepare(`
            SELECT COUNT(*) AS total
            FROM ${tabela}
        `).get();

        return {
            tabela,
            registros: quantidade.total,
            situacao: 'OK'
        };

    });

    // ========================================
    // ENCOMENDAS SEM PRODUTOS
    // ========================================

    const pedidosSemItens = banco.prepare(`
        SELECT e.id
        FROM encomendas e
        WHERE NOT EXISTS (
            SELECT 1
            FROM itens_encomenda i
            WHERE i.encomenda_id = e.id
        )
        LIMIT 10
    `).all();

    if (pedidosSemItens.length > 0) {

        throw new Error(
            'Encomendas sem produtos: ' +
            pedidosSemItens.map(p => p.id).join(', ')
        );

    }

    // ========================================
    // CONFERIR VALORES DOS PEDIDOS
    // ========================================

    const valoresDivergentes = banco.prepare(`
        SELECT
            e.id,
            e.valor_total_centavos AS total_pedido,
            SUM(i.valor_total_centavos) AS total_itens
        FROM encomendas e
        INNER JOIN itens_encomenda i
            ON i.encomenda_id = e.id
        GROUP BY e.id
        HAVING
            e.valor_total_centavos <>
            SUM(i.valor_total_centavos)
        LIMIT 10
    `).all();

    if (valoresDivergentes.length > 0) {

        throw new Error(
            'Valores divergentes nas encomendas: ' +
            valoresDivergentes.map(p => p.id).join(', ')
        );

    }

    // ========================================
    // CONFERIR PAGAMENTOS
    // ========================================

    const pagamentosInvalidos = banco.prepare(`
        SELECT
            e.id,
            e.valor_total_centavos,
            SUM(p.valor_centavos) AS total_pago
        FROM encomendas e
        INNER JOIN pagamentos p
            ON p.encomenda_id = e.id
        GROUP BY e.id
        HAVING
            SUM(p.valor_centavos) > e.valor_total_centavos
            OR e.status = 'Cancelado'
        LIMIT 10
    `).all();

    if (pagamentosInvalidos.length > 0) {

        throw new Error(
            'Pagamentos inconsistentes nas encomendas: ' +
            pagamentosInvalidos.map(p => p.id).join(', ')
        );

    }

    // ========================================
    // CONFERIR MODO DO SISTEMA
    // ========================================

    const configuracao = banco.prepare(`
        SELECT valor
        FROM configuracoes
        WHERE chave = ?
    `).get('modo_sistema');

    if (
        !configuracao ||
        !['teste', 'producao'].includes(configuracao.valor)
    ) {

        throw new Error(
            'Modo do sistema inválido ou ausente.'
        );

    }

    return {
        registros,
        modo_sistema: configuracao.valor
    };

}

module.exports = {
    validarBanco,
    TABELAS_OBRIGATORIAS
};
