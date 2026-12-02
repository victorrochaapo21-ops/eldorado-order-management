const express = require('express');

const router = express.Router();

const {
    autenticar,
    autorizar
} = require('../middlewares/authMiddleware');

const controller = require(
    '../controllers/historicoController'
);

router.get(
    '/',
    autenticar,
    autorizar('Administrador'),
    controller.listarHistorico
);

module.exports = router;