const path = require('node:path');

// ========================================
// VARIÁVEIS DE AMBIENTE
// ========================================

require('dotenv').config({

    path: path.join(__dirname, '.env')

});

const express = require('express');
const configuracoesRoutes = require(
    './routes/configuracoesRoutes'
);

const session = require('express-session');

const helmet = require('helmet');

// ========================================
// BANCO DE DADOS
// ========================================

const db = require('./database/database');

// ========================================
// SEGURANÇA E SESSÕES
// ========================================

const SQLiteSessionStore = require(
    './utils/sessionStore'
);

const { autenticar } = require(
    './middlewares/authMiddleware'
);

// ========================================
// ROTAS
// ========================================

const authRoutes = require(
    './routes/authRoutes'
);

const clientesRoutes = require(
    './routes/clientesRoutes'
);

const produtosRoutes = require(
    './routes/produtosRoutes'
);

const encomendasRoutes = require(
    './routes/encomendasRoutes'
);

const pagamentosRoutes = require(
    './routes/pagamentosRoutes'
);

const usuariosRoutes = require(
    './routes/usuariosRoutes'
);

const historicoRoutes = require(
    './routes/historicoRoutes'
);

// ========================================
// BACKUP AUTOMÁTICO
// ========================================

const { iniciarBackupAutomatico } = require(
    './utils/backup'
);

// ========================================
// CONFIGURAÇÕES
// ========================================

const app = express();

const PORT = Number(
    process.env.PORT || 3000
);

const HOST =
    process.env.HOST || '127.0.0.1';

const HORAS_SESSAO = Number(
    process.env.SESSION_MAX_AGE_HOURS || 8
);

if (
    !Number.isFinite(HORAS_SESSAO) ||
    HORAS_SESSAO <= 0
) {

    throw new Error(
        'Duração da sessão inválida'
    );

}

const DURACAO_SESSAO =
    HORAS_SESSAO * 60 * 60 * 1000;

if (

    !process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 64

) {

    throw new Error(

        'Configure uma SESSION_SECRET segura no arquivo .env'

    );

}

// ========================================
// CABEÇALHOS DE SEGURANÇA
// ========================================

app.disable('x-powered-by');

app.use(helmet({

    // Compatibilidade com a interface atual

    contentSecurityPolicy: false,

    // O servidor ainda utiliza HTTP local

    strictTransportSecurity: false

}));

// ========================================
// CONFIGURAÇÃO JSON
// ========================================

app.use(express.json({

    limit: '100kb'

}));

// ========================================
// SESSÕES PERSISTENTES
// ========================================

const armazenamentoSessoes =
    new SQLiteSessionStore({

        duracao: DURACAO_SESSAO

    });

app.use(session({

    name: 'eldorado.portfolio.sid',

    secret: process.env.SESSION_SECRET,

    store: armazenamentoSessoes,

    resave: false,

    saveUninitialized: false,

    rolling: true,

    cookie: {

        httpOnly: true,

        secure: false,

        sameSite: 'lax',

        maxAge: DURACAO_SESSAO

    }

}));

// ========================================
// FRONT-END
// ========================================

app.use(

    express.static(

        path.join(__dirname, 'public')

    )

);

// ========================================
// AUTENTICAÇÃO
// ========================================

app.use('/api/auth', authRoutes);

// ========================================
// PROTEGER APIS
// ========================================

app.use('/api', autenticar);

// ========================================
// STATUS DO SISTEMA
// ========================================

app.get('/api/status', (req, res) => {

    const teste = db.prepare(`
        SELECT 1 AS conectado
    `).get();

    res.json({

        sistema: 'Panificadora Eldorado',

        servidor: 'Online',

        banco_de_dados:

            teste.conectado === 1

                ? 'Conectado'

                : 'Desconectado'

    });

});

// ========================================
// ROTAS DO SISTEMA
// ========================================

app.use('/api/clientes', clientesRoutes);

app.use('/api/produtos', produtosRoutes);

app.use('/api/encomendas', encomendasRoutes);

app.use('/api/pagamentos', pagamentosRoutes);

app.use('/api/usuarios', usuariosRoutes);

app.use('/api/historico', historicoRoutes);

app.use(
    '/api/configuracoes',
    configuracoesRoutes
);

// ========================================
// TRATAMENTO DE ERROS
// ========================================

app.use((erro, req, res, next) => {

    console.error(erro);

    if (res.headersSent) {

        return next(erro);

    }

    const status = erro.status === 413
        ? 413
        : erro.status === 400
            ? 400
            : 500;

    return res.status(status).json({

        erro: status === 413
            ? 'Requisição muito grande'
            : status === 400
                ? 'Requisição inválida'
                : 'Erro interno do servidor'

    });

});

// ========================================
// INICIALIZAÇÃO DO SERVIDOR
// ========================================

app.listen(PORT, HOST, () => {

    console.log('');

    console.log('======================================');

    console.log('    SISTEMA PANIFICADORA ELDORADO');

    console.log('======================================');

    console.log('Servidor iniciado com sucesso!');

    console.log(`Acesse: http://${HOST}:${PORT}`);

    console.log('');

    console.log('[SEGURANÇA] Helmet ativado.');

    console.log('[SEGURANÇA] Limite de login ativado.');

    console.log('[SESSÕES] Armazenamento SQLite ativo.');

    console.log(
        `[SESSÕES] Duração: ${HORAS_SESSAO} horas de inatividade.`
    );

    console.log('======================================');

    console.log(
    '[PORTFÓLIO] Ambiente demonstrativo iniciado.'
);

console.log(
    '[BACKUP] Backup automático desativado na demonstração.'
);

});
