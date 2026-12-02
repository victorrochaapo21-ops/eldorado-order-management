const express = require('express');

const router = express.Router();

const controller = require(
    '../controllers/configuracoesController'
);

const {
    autenticar,
    autorizar
} = require('../middlewares/authMiddleware');

const { rateLimit } = require('express-rate-limit');

// Limitar tentativas administrativas

const limiteAdministrativo = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 5,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        erro: 'Muitas tentativas. Aguarde 15 minutos.'
    }

});

// Acesso exclusivo do administrador

router.use(
    autenticar,
    autorizar('Administrador')
);

// Consultar configurações

router.get(
    '/',
    controller.consultarConfiguracoes
);

// Realizar backup

router.post(
    '/backup',
    controller.criarBackup
);

// Limpar dados de teste

router.post(
    '/limpar-testes',
    limiteAdministrativo,
    controller.limparTestes
);

// Ativar modo de produção

router.post(
    '/ativar-producao',
    limiteAdministrativo,
    controller.ativarProducao
);

module.exports = router;