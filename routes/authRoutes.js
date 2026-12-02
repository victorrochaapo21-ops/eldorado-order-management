const express = require('express');

const router = express.Router();

const controller = require(
    '../controllers/authController'
);

const { autenticar } = require(
    '../middlewares/authMiddleware'
);

const loginLimiter = require(
    '../middlewares/loginLimiter'
);

// Login com proteção contra tentativas excessivas

router.post(
    '/login',
    loginLimiter,
    controller.login
);

// Consultar sessão

router.get(
    '/sessao',
    autenticar,
    controller.sessao
);

// Encerrar sessão

router.post(
    '/logout',
    controller.logout
);

module.exports = router;
