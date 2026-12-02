const express = require('express');
const router = express.Router();

const controller = require(
    '../controllers/pagamentosController'
);

// Consultar financeiro da encomenda
router.get('/:id', controller.consultarFinanceiro);

// Registrar pagamento
router.post('/:id', controller.registrarPagamento);

module.exports = router;
