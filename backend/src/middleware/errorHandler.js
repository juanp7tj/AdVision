/**
 * Error handler centralizado.
 * Converte qualquer erro em resposta JSON padronizada.
 * Loga erros não operacionais (bugs) com stack trace.
 */

import logger from '../utils/logger.js';
import { isOperationalError, AppError } from '../utils/errors.js';

export function errorHandler(err, req, res, next) {
    const requestId = req.requestId || 'unknown';
    const log = logger.child({ requestId });

    // Erro operacional (esperado): loga como warn, retorna status/code da classe
    if (isOperationalError(err)) {
        log.warn({ err: { message: err.message, code: err.code, statusCode: err.statusCode, details: err.details } }, 'Operational error');
        return res.status(err.statusCode).json({
            success: false,
            error: err.message,
            code: err.code,
            details: err.details,
            requestId,
        });
    }

    // Erro de validação Zod
    if (err.name === 'ZodError') {
        log.warn({ err: { message: err.message, issues: err.issues } }, 'Validation error');
        return res.status(400).json({
            success: false,
            error: 'Dados de entrada inválidos',
            code: 'VALIDATION_ERROR',
            details: err.issues.map(i => ({ path: i.path.join('.'), message: i.message })),
            requestId,
        });
    }

    // Erro de sintaxe JSON
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        log.warn({ err: { message: err.message } }, 'JSON parse error');
        return res.status(400).json({
            success: false,
            error: 'JSON inválido no corpo da requisição',
            code: 'INVALID_JSON',
            requestId,
        });
    }

    // Erro não operacional (bug): loga como error com stack, retorna 500 genérico
    log.error({ err: { message: err.message, stack: err.stack } }, 'Unhandled error');
    return res.status(500).json({
        success: false,
        error: 'Erro interno do servidor',
        code: 'INTERNAL_ERROR',
        requestId,
    });
}

/**
 * Handler para rotas não encontradas (404).
 */
export function notFoundHandler(req, res) {
    res.status(404).json({
        success: false,
        error: `Rota ${req.method} ${req.url} não encontrada`,
        code: 'NOT_FOUND',
        requestId: req.requestId,
    });
}