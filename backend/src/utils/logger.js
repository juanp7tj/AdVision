/**
 * Logger estruturado com Pino.
 * - Dev: pretty print colorido
 * - Prod: JSON estruturado
 * - Redaction automático de campos sensíveis
 */

import pino from 'pino';
import crypto from 'crypto';
import config from '../config/index.js';

const isDev = config.nodeEnv !== 'production';

const redactPaths = [
    'req.headers.authorization',
    'req.headers.cookie',
    'req.body.password',
    'req.body.access_token',
    'req.body.api_key',
    'req.body.app_secret',
    'req.body.token',
    'res.body.token',
    'res.body.access_token',
    'res.body.api_key',
    'user.password_hash',
    'credential.access_token',
    'credential.app_secret',
    'credential.api_key',
    '*.password',
    '*.secret',
    '*.token',
    '*.api_key',
];

const logger = pino({
    level: config.nodeEnv === 'production' ? 'info' : 'debug',
    redact: {
        paths: redactPaths,
        censor: '[REDACTED]',
    },
    transport: isDev ? {
        target: 'pino-pretty',
        options: {
            colorize: true,
            translateTime: 'HH:MM:ss Z',
            ignore: 'pid,hostname',
        },
    } : undefined,
    base: {
        service: 'advision-backend',
        version: '1.0.0',
    },
});

/**
 * Cria logger filho com contexto (request_id, user_id, etc.)
 */
export function childLogger(bindings) {
    return logger.child(bindings);
}

/**
 * Middleware para adicionar logger ao request com request_id.
 */
export function requestLoggerMiddleware() {
    return (req, res, next) => {
        const requestId = crypto.randomUUID().slice(0, 8);
        req.requestId = requestId;
        req.log = logger.child({ requestId });

        const start = process.hrtime.bigint();
        res.on('finish', () => {
            const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
            req.log.info({
                method: req.method,
                url: req.url,
                status: res.statusCode,
                durationMs: Math.round(durationMs),
                ip: req.ip,
            }, 'HTTP Request');
        });

        next();
    };
}

export default logger;