const {
    rateLimit
} = require('express-rate-limit');

// ========================================
// PROTEÇÃO CONTRA TENTATIVAS DE LOGIN
// ========================================

const loginLimiter = rateLimit({

    // Período de 15 minutos

    windowMs: 15 * 60 * 1000,

    // Máximo de cinco tentativas

    limit: 5,

    // Não contabilizar logins bem-sucedidos

    skipSuccessfulRequests: true,

    standardHeaders: 'draft-7',

    legacyHeaders: false,

    handler: (req, res) => {

        return res.status(429).json({

            erro:
                'Muitas tentativas de login. ' +
                'Aguarde até 15 minutos e tente novamente.'

        });

    }

});

module.exports = loginLimiter;
