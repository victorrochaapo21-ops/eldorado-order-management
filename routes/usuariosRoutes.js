const express = require('express');

const router = express.Router();

const controller = require(
    '../controllers/usuariosController'
);

const {
    autenticar,
    autorizar
} = require('../middlewares/authMiddleware');

// Todas as rotas deste módulo são administrativas

router.use(
    autenticar,
    autorizar('Administrador')
);

// Listar funcionários

router.get(
    '/',
    controller.listarUsuarios
);

// Buscar funcionário

router.get(
    '/:id',
    controller.buscarUsuario
);

// Cadastrar funcionário

router.post(
    '/',
    controller.cadastrarUsuario
);

// Editar funcionário

router.put(
    '/:id',
    controller.editarUsuario
);

// Ativar ou desativar

router.patch(
    '/:id/ativo',
    controller.alterarAtivo
);

// Redefinir senha

router.patch(
    '/:id/senha',
    controller.redefinirSenha
);

module.exports = router;
