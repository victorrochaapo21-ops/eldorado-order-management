const express = require('express');
const router = express.Router();

const controller = require('../controllers/clientesController');

// Rotas de clientes
router.get('/', controller.listarClientes);

router.get('/:id', controller.buscarCliente);

router.post('/', controller.cadastrarCliente);

router.put('/:id', controller.atualizarCliente);

router.delete('/:id', controller.excluirCliente);

module.exports = router;
