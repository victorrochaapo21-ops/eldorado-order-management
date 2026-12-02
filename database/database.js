const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

// Localização do banco de dados
const db = new DatabaseSync(
    path.join(__dirname, 'eldorado.db')
);

// Ativar relacionamentos entre tabelas
db.exec('PRAGMA foreign_keys = ON');

// Tabela de clientes
db.exec(`
    CREATE TABLE IF NOT EXISTS clientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        telefone TEXT,
        data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

// Tabela de produtos
db.exec(`
    CREATE TABLE IF NOT EXISTS produtos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        categoria TEXT NOT NULL,
        preco_centavos INTEGER NOT NULL CHECK (preco_centavos >= 0)
    );
`);

// Tabela de encomendas
db.exec(`
    CREATE TABLE IF NOT EXISTS encomendas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cliente_id INTEGER NOT NULL,
        produto_id INTEGER NOT NULL,
        quantidade INTEGER DEFAULT 1 CHECK (quantidade > 0),
        peso REAL,
        sabor TEXT,
        recheio TEXT,
        decoracao TEXT,
        mensagem_bolo TEXT,
        observacoes TEXT,
        data_retirada TEXT NOT NULL,
        hora_retirada TEXT NOT NULL,
        valor_total_centavos INTEGER NOT NULL CHECK (valor_total_centavos >= 0),
        status TEXT DEFAULT 'Pendente'
            CHECK (status IN (
                'Pendente',
                'Confirmado',
                'Em produção',
                'Pronto',
                'Entregue',
                'Cancelado'
            )),
        data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cliente_id) REFERENCES clientes(id),
        FOREIGN KEY (produto_id) REFERENCES produtos(id)
    );
`);

// Tabela de pagamentos
db.exec(`
    CREATE TABLE IF NOT EXISTS pagamentos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        encomenda_id INTEGER NOT NULL,
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
        forma_pagamento TEXT NOT NULL,
        data_pagamento DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (encomenda_id) REFERENCES encomendas(id)
    );
`);

console.log('Banco de dados Eldorado conectado!');
console.log('Tabelas criadas com sucesso!');

// Tabela de usuários do sistema

db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (

        id INTEGER PRIMARY KEY AUTOINCREMENT,

        nome TEXT NOT NULL,

        usuario TEXT NOT NULL UNIQUE,

        senha_hash TEXT NOT NULL,

        perfil TEXT NOT NULL CHECK (
            perfil IN (
                'Administrador',
                'Atendente',
                'Producao'
            )
        ),

        ativo INTEGER NOT NULL DEFAULT 1,

        data_cadastro TEXT DEFAULT CURRENT_TIMESTAMP

    )
`);
// Tabela de histórico de operações

db.exec(`
    CREATE TABLE IF NOT EXISTS historico_operacoes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario_id INTEGER NOT NULL,
        funcionario TEXT NOT NULL,
        operacao TEXT NOT NULL,
        modulo TEXT NOT NULL,
        registro_id INTEGER,
        descricao TEXT,
        data_hora TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (usuario_id)
            REFERENCES usuarios(id)
    )
`);
// ========================================
// CONFIGURAÇÕES DO SISTEMA
// ========================================

db.exec(`
    CREATE TABLE IF NOT EXISTS configuracoes (
        chave TEXT PRIMARY KEY,
        valor TEXT NOT NULL,
        data_atualizacao TEXT DEFAULT CURRENT_TIMESTAMP
    )
`);

db.prepare(`
    INSERT OR IGNORE INTO configuracoes (
        chave,
        valor
    )
    VALUES (?, ?)
`).run('modo_sistema', 'teste');

// ========================================
// ITENS DA ENCOMENDA
// ========================================

db.exec(`
    CREATE TABLE IF NOT EXISTS itens_encomenda (

        id INTEGER PRIMARY KEY AUTOINCREMENT,

        encomenda_id INTEGER NOT NULL,

        produto_id INTEGER NOT NULL,

        quantidade INTEGER NOT NULL DEFAULT 1
            CHECK (quantidade > 0),

        peso REAL,

        sabor TEXT,

        recheio TEXT,

        decoracao TEXT,

        mensagem_bolo TEXT,

        observacoes TEXT,

        valor_total_centavos INTEGER NOT NULL
            CHECK (valor_total_centavos >= 0),

        data_cadastro TEXT DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (encomenda_id)
            REFERENCES encomendas(id)
            ON DELETE CASCADE,

        FOREIGN KEY (produto_id)
            REFERENCES produtos(id)

    )
`);

// Índices para melhorar as consultas

db.exec(`
    CREATE INDEX IF NOT EXISTS
        idx_itens_encomenda

    ON itens_encomenda(encomenda_id);
`);

db.exec(`
    CREATE INDEX IF NOT EXISTS
        idx_itens_produto

    ON itens_encomenda(produto_id);
`);
module.exports = db;
