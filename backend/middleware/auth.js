/**
 * Middleware de autenticação JWT (HS256).
 * - requireAuth: exige Bearer token válido; injeta req.user { id, email, role }
 * - requireRole('admin'): exige papel específico
 * - signToken / getJWTSecret usados pelas rotas de auth
 */

const jwt = require('jsonwebtoken');

function getJWTSecret() {
    return process.env.JWT_SECRET || null;
}

function signToken(user, expiresIn = '12h') {
    const secret = getJWTSecret();
    if (!secret) throw new Error('JWT_SECRET não configurado no servidor.');
    return jwt.sign(
        { sub: user.id, email: user.email, role: user.role },
        secret,
        { expiresIn, issuer: 'advision' }
    );
}

function requireAuth(req, res, next) {
    const secret = getJWTSecret();
    if (!secret) {
        return res.status(503).json({
            success: false,
            error: 'Servidor não configurado para autenticação (JWT_SECRET ausente no .env).'
        });
    }

    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
        return res.status(401).json({ success: false, error: 'Autenticação necessária' });
    }

    try {
        const payload = jwt.verify(token, secret, { issuer: 'advision' });
        req.user = { id: payload.sub, email: payload.email, role: payload.role };
        next();
    } catch (err) {
        const expired = err.name === 'TokenExpiredError';
        return res.status(401).json({
            success: false,
            error: expired ? 'Sessão expirada' : 'Token inválido',
            requires_login: true
        });
    }
}

function requireRole(role) {
    return (req, res, next) => {
        if (!req.user) return res.status(401).json({ success: false, error: 'Autenticação necessária' });
        if (req.user.role !== role) {
            return res.status(403).json({ success: false, error: `Acesso restrito a '${role}'` });
        }
        next();
    };
}

module.exports = { requireAuth, requireRole, signToken, getJWTSecret };
