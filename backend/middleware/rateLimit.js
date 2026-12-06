/**
 * Rate limiting (express-rate-limit).
 * - globalLimiter: 100 req/min por IP nas rotas /api
 * - authLimiter:   10 req/min por IP em /api/auth (brute-force)
 * - aiLimiter:     30 req/min por IP em /api/ai (proteção de custo NVIDIA)
 */

const { rateLimit } = require('express-rate-limit');

function jsonHandler(message) {
    return (req, res) => res.status(429).json({ success: false, error: message });
}

const globalLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: jsonHandler('Limite de 100 requisições/minuto excedido. Tente novamente em instantes.')
});

const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: jsonHandler('Muitas tentativas de autenticação. Aguarde 1 minuto.')
});

const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: jsonHandler('Limite de uso da IA (30 req/min) excedido.')
});

module.exports = { globalLimiter, authLimiter, aiLimiter };
