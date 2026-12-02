const express = require('express');
const router = express.Router();

const { autorizar } = require('../middlewares/authMiddleware');

const controller = require('../controllers/encomendasController');

// Listar encomendas
router.get('/', controller.listarEncomendas);

// Buscar encomenda
router.get('/:id', controller.buscarEncomenda);

// Cadastrar encomenda
router.post('/', controller.cadastrarEncomenda);

// Editar encomenda
router.put('/:id', controller.editarEncomenda);

// Atualizar status da encomenda
router.patch('/:id/status', controller.atualizarStatus);

// Cancelar encomenda - SOMENTE ADMINISTRADOR
router.patch(
    '/:id/cancelar',
    autorizar('Administrador'),
    controller.cancelarEncomenda
);

// Rota alternativa de cancelamento - SOMENTE ADMINISTRADOR
router.delete(
    '/:id',
    autorizar('Administrador'),
    controller.cancelarEncomenda
);

module.exports = router;
