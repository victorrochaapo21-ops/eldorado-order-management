const path = require('node:path');
const bcrypt = require('bcryptjs');

// ========================================
// PROTEÇÃO DO AMBIENTE
// ========================================

const raiz = path.resolve(__dirname, '..');

require('dotenv').config({
    path: path.join(raiz, '.env')
});

if (
    path.basename(raiz) !== 'eldorado-portfolio' ||
    process.env.PORT !== '3002' ||
    process.env.HOST !== '127.0.0.1' ||
    process.env.NODE_ENV !== 'development'
) {
    console.error(
        'Operação bloqueada: ambiente demonstrativo inválido.'
    );

    process.exit(1);
}

const db = require('../database/database');

let transacaoAberta = false;

try {

    // ========================================
    // INICIAR TRANSAÇÃO
    // ========================================

    db.exec('BEGIN IMMEDIATE');

    transacaoAberta = true;

    const modo = db.prepare(`
        SELECT valor
        FROM configuracoes
        WHERE chave = 'modo_sistema'
    `).get();

    if (modo?.valor !== 'teste') {
        throw new Error(
            'O banco precisa estar em modo de teste.'
        );
    }

    // ========================================
    // IMPEDIR DUPLICAÇÃO DOS DADOS
    // ========================================

    const tabelas = [
        'clientes',
        'produtos',
        'encomendas',
        'itens_encomenda',
        'pagamentos',
        'usuarios',
        'historico_operacoes'
    ];

    for (const tabela of tabelas) {

        const registro = db.prepare(`
            SELECT COUNT(*) AS total
            FROM ${tabela}
        `).get();

        if (registro.total > 0) {

            throw new Error(
                `A tabela ${tabela} já contém registros. ` +
                'Nenhum dado será sobrescrito.'
            );

        }

    }

    // ========================================
    // USUÁRIOS DEMONSTRATIVOS
    // ========================================

    const inserirUsuario = db.prepare(`
        INSERT INTO usuarios (
            nome,
            usuario,
            senha_hash,
            perfil,
            ativo
        )
        VALUES (?, ?, ?, ?, 1)
    `);

    const admin = inserirUsuario.run(
        'Administrador Demo',
        'admin.demo',
        bcrypt.hashSync('DemoAdmin2026!', 12),
        'Administrador'
    );

    inserirUsuario.run(
        'Atendente Demo',
        'atendente.demo',
        bcrypt.hashSync('DemoAtendente2026!', 12),
        'Atendente'
    );

    // ========================================
    // CLIENTES FICTÍCIOS
    // ========================================

    const clientes = [
        'Cliente Demo 01',
        'Cliente Demo 02',
        'Cliente Demo 03',
        'Cliente Demo 04',
        'Cliente Demo 05',
        'Cliente Demo 06',
        'Cliente Demo 07',
        'Cliente Demo 08',
        'Cliente Demo 09',
        'Cliente Demo 10'
    ];

    const inserirCliente = db.prepare(`
        INSERT INTO clientes (
            nome,
            telefone
        )
        VALUES (?, ?)
    `);

    const idsClientes = clientes.map(nome => {

        const resultado = inserirCliente.run(
            nome,
            null
        );

        return Number(resultado.lastInsertRowid);

    });

    // ========================================
    // PRODUTOS DEMONSTRATIVOS
    // Valores em centavos
    // ========================================

    const produtos = [
        ['Bolo Confeitado', 'Bolos', 9000],
        ['Bolo de Chocolate', 'Bolos', 8000],
        ['Bolo de Cenoura', 'Bolos', 4500],
        ['Bolo de Aniversário', 'Bolos', 12000],
        ['Torta Salgada', 'Tortas', 7000],
        ['Torta de Chocolate', 'Tortas', 8500],
        ['Torta de Limão', 'Tortas', 6500],
        ['Cento de Coxinhas', 'Salgados', 7000],
        ['Cento de Risoles', 'Salgados', 6500],
        ['Cento de Empadas', 'Salgados', 8000],
        ['Cento de Brigadeiros', 'Doces', 9000],
        ['Cento de Beijinhos', 'Doces', 8500]
    ];

    const inserirProduto = db.prepare(`
        INSERT INTO produtos (
            nome,
            categoria,
            preco_centavos
        )
        VALUES (?, ?, ?)
    `);

    const catalogo = produtos.map(produto => {

        const resultado = inserirProduto.run(
            ...produto
        );

        return {
            id: Number(resultado.lastInsertRowid),
            nome: produto[0],
            categoria: produto[1],
            preco: produto[2]
        };

    });

    // ========================================
    // DATA RELATIVA AO DIA DA EXECUÇÃO
    // ========================================

    function gerarData(dias) {

        const hoje = new Intl.DateTimeFormat(
            'en-CA',
            {
                timeZone: 'America/Belem',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }
        ).formatToParts(new Date());

        const obter = tipo =>
            hoje.find(p => p.type === tipo).value;

        const data = new Date(Date.UTC(
            Number(obter('year')),
            Number(obter('month')) - 1,
            Number(obter('day'))
        ));

        data.setUTCDate(
            data.getUTCDate() + dias
        );

        return data.toISOString().slice(0, 10);

    }

    // ========================================
    // PREPARAR ENCOMENDAS
    // ========================================

    const inserirEncomenda = db.prepare(`
        INSERT INTO encomendas (
            cliente_id,
            produto_id,
            quantidade,
            peso,
            sabor,
            recheio,
            decoracao,
            mensagem_bolo,
            observacoes,
            data_retirada,
            hora_retirada,
            valor_total_centavos,
            status
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const inserirItem = db.prepare(`
        INSERT INTO itens_encomenda (
            encomenda_id,
            produto_id,
            quantidade,
            peso,
            sabor,
            recheio,
            decoracao,
            mensagem_bolo,
            observacoes,
            valor_total_centavos
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const inserirPagamento = db.prepare(`
        INSERT INTO pagamentos (
            encomenda_id,
            valor_centavos,
            forma_pagamento
        )
        VALUES (?, ?, ?)
    `);

    const statusPedidos = [
        'Pendente',
        'Confirmado',
        'Em produção',
        'Pronto',
        'Entregue',
        'Confirmado',
        'Pendente',
        'Em produção',
        'Pronto',
        'Entregue',
        'Cancelado',
        'Confirmado',
        'Pendente',
        'Em produção',
        'Confirmado'
    ];

    const formasPagamento = [
        'Pix',
        'Dinheiro',
        'Débito',
        'Crédito'
    ];

    // ========================================
    // GERAR 15 ENCOMENDAS
    // ========================================

    for (let i = 0; i < 15; i++) {

        const clienteId =
            idsClientes[i % idsClientes.length];

        const status = statusPedidos[i];

        const quantidadeItens = (i % 3) + 1;

        const itens = [];

        for (let j = 0; j < quantidadeItens; j++) {

            const produto =
                catalogo[(i + j) % catalogo.length];

            const quantidade = j === 0 ? 1 : 2;

            const bolo = produto.categoria === 'Bolos';

            itens.push({

                produto_id: produto.id,

                quantidade,

                peso: bolo ? 2 : null,

                sabor: bolo ? 'Chocolate' : '',

                recheio: bolo ? 'Brigadeiro' : '',

                decoracao: bolo ? 'Azul e branco' : '',

                mensagem_bolo: bolo
                    ? 'Feliz aniversário!'
                    : '',

                observacoes: 'Pedido demonstrativo',

                valor: produto.preco * quantidade

            });

        }

        const total = itens.reduce(
            (soma, item) => soma + item.valor,
            0
        );

        const primeiro = itens[0];

        const dias = status === 'Entregue'
            ? -2
            : i % 7;

        const dataRetirada = gerarData(dias);

        const horaRetirada =
            `${String(8 + (i % 10)).padStart(2, '0')}:00`;

        const resultado = inserirEncomenda.run(

            clienteId,

            primeiro.produto_id,

            primeiro.quantidade,

            primeiro.peso,

            primeiro.sabor,

            primeiro.recheio,

            primeiro.decoracao,

            primeiro.mensagem_bolo,

            'Encomenda fictícia para demonstração',

            dataRetirada,

            horaRetirada,

            total,

            status

        );

        const encomendaId = Number(
            resultado.lastInsertRowid
        );

        // Salvar todos os produtos da encomenda

        for (const item of itens) {

            inserirItem.run(

                encomendaId,

                item.produto_id,

                item.quantidade,

                item.peso,

                item.sabor,

                item.recheio,

                item.decoracao,

                item.mensagem_bolo,

                item.observacoes,

                item.valor

            );

        }

        // ====================================
        // PAGAMENTOS FICTÍCIOS
        // ====================================

        const entrada = Math.ceil(total / 2);

        if (
            status !== 'Pendente' &&
            status !== 'Cancelado'
        ) {

            inserirPagamento.run(

                encomendaId,

                entrada,

                formasPagamento[
                    i % formasPagamento.length
                ]

            );

        }

        if (status === 'Entregue') {

            inserirPagamento.run(

                encomendaId,

                total - entrada,

                'Pix'

            );

        }

    }

    // ========================================
    // HISTÓRICO DEMONSTRATIVO
    // ========================================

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

        Number(admin.lastInsertRowid),

        'Administrador Demo',

        'Inicialização',

        'Configurações',

        null,

        'Banco demonstrativo criado para portfólio.'

    );

    // ========================================
    // VALIDAR INTEGRIDADE
    // ========================================

    const { validarBanco } = require(
        '../utils/integridade'
    );

    const resultado = validarBanco(db);

    db.exec('COMMIT');

    transacaoAberta = false;

    // ========================================
    // RESULTADO FINAL
    // ========================================

    console.log('');
    console.log('====================================');
    console.log(' BANCO DEMONSTRATIVO CRIADO!');
    console.log('====================================');

    console.table(resultado.registros);

    console.log('');
    console.log('Administrador: admin.demo');
    console.log('Senha: DemoAdmin2026!');
    console.log('');
    console.log('Atendente: atendente.demo');
    console.log('Senha: DemoAtendente2026!');
    console.log('');
    console.log('Execute npm start para iniciar.');
    console.log('====================================');

} catch (erro) {

    if (transacaoAberta) {

        db.exec('ROLLBACK');

    }

    console.error(
        'Erro ao criar demonstração:',
        erro.message
    );

    process.exitCode = 1;

} finally {

    db.close();

}