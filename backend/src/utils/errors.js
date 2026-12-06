/**
 * Classes de erro padronizadas para a aplicação.
 * Todas herdam de AppError para tratamento centralizado.
 */

export class AppError extends Error {
    constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
        super(message);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        this.isOperational = true; // Erro esperado/controlado
        Error.captureStackTrace(this, this.constructor);
    }
}

export class ValidationError extends AppError {
    constructor(message, details = null) {
        super(message, 400, 'VALIDATION_ERROR', details);
    }
}

export class AuthenticationError extends AppError {
    constructor(message = 'Autenticação necessária', details = null) {
        super(message, 401, 'AUTHENTICATION_ERROR', details);
    }
}

export class AuthorizationError extends AppError {
    constructor(message = 'Acesso negado', details = null) {
        super(message, 403, 'AUTHORIZATION_ERROR', details);
    }
}

export class NotFoundError extends AppError {
    constructor(message = 'Recurso não encontrado', details = null) {
        super(message, 404, 'NOT_FOUND', details);
    }
}

export class ConflictError extends AppError {
    constructor(message = 'Conflito de recurso', details = null) {
        super(message, 409, 'CONFLICT', details);
    }
}

export class RateLimitError extends AppError {
    constructor(message = 'Limite de requisições excedido', details = null) {
        super(message, 429, 'RATE_LIMIT_EXCEEDED', details);
    }
}

export class ExternalServiceError extends AppError {
    constructor(message = 'Erro em serviço externo', service = 'unknown', details = null) {
        super(message, 502, 'EXTERNAL_SERVICE_ERROR', { service, ...details });
    }
}

export class CryptoError extends AppError {
    constructor(message = 'Erro de criptografia', details = null) {
        super(message, 500, 'CRYPTO_ERROR', details);
    }
}

/**
 * Verifica se erro é operacional (esperado) vs programático (bug).
 */
export function isOperationalError(error) {
    return error instanceof AppError && error.isOperational === true;
}