const express = require('express');
const router = express.Router();

const { autorizar } = require('../middlewares/authMiddleware');

const controller = require('../controllers/produtosController');

// Listar produtos
router.get('/', controller.listarProdutos);

// Buscar produto
router.get('/:id', controller.buscarProduto);

// Cadastrar produto
router.post(
    '/',
    autorizar('Administrador'),
    controller.cadastrarProduto
);

// Atualizar produto
router.put(
    '/:id',
    autorizar('Administrador'),
    controller.atualizarProduto
);

// Excluir produto
router.delete(
    '/:id',
    autorizar('Administrador'),
    controller.excluirProduto
);

module.exports = router;
