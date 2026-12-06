/**
 * Validation middleware usando Zod.
 * Schemas centralizados por rota; middleware genérico valida body/query/params.
 */

import { z } from 'zod';
import { ValidationError } from '../utils/errors.js';

/**
 * Cria middleware de validação para um schema Zod.
 * @param {z.ZodSchema} schema - Schema Zod
 * @param {'body'|'query'|'params'} source - Onde validar
 */
export function validate(schema, source = 'body') {
    return (req, res, next) => {
        const data = req[source];
        const result = schema.safeParse(data);

        if (!result.success) {
            const issues = result.error.issues.map(i => ({
                path: i.path.join('.'),
                message: i.message,
            }));
            throw new ValidationError('Dados de entrada inválidos', issues);
        }

        // Substitui dado validado (coerced/typed)
        req[source] = result.data;
        next();
    };
}

// ============================================
// Schemas reutilizáveis
// ============================================

export const schemas = {
    // Auth
    register: z.object({
        body: z.object({
            email: z.string().email('E-mail inválido'),
            password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
        }),
    }),

    login: z.object({
        body: z.object({
            email: z.string().email('E-mail inválido'),
            password: z.string().min(1, 'Senha é obrigatória'),
        }),
    }),

    // Credenciais Meta
    createCredential: z.object({
        body: z.object({
            name: z.string().min(1, 'Nome é obrigatório').max(100),
            access_token: z.string().min(1, 'Access token é obrigatório'),
            app_id: z.string().min(1, 'App ID é obrigatório'),
            app_secret: z.string().optional(),
            campaign_id: z.string().optional(),
            account_id: z.string().optional(),
        }),
    }),

    updateCredential: z.object({
        body: z.object({
            name: z.string().min(1).max(100).optional(),
            access_token: z.string().min(1).optional(),
            app_id: z.string().min(1).optional(),
            app_secret: z.string().optional(),
            campaign_id: z.string().optional(),
            account_id: z.string().optional(),
            is_valid: z.boolean().optional(),
        }),
        params: z.object({
            id: z.string().regex(/^\d+$/, 'ID deve ser numérico'),
        }),
    }),

    credentialId: z.object({
        params: z.object({
            id: z.string().regex(/^\d+$/, 'ID deve ser numérico'),
        }),
    }),

    // Credenciais NVIDIA
    createNvidiaCredential: z.object({
        body: z.object({
            name: z.string().min(1, 'Nome é obrigatório').max(100),
            api_key: z.string().min(1, 'API Key é obrigatória'),
            api_id: z.string().optional(),
            model: z.string().optional(),
        }),
    }),

    nvidiaCredentialId: z.object({
        params: z.object({
            id: z.string().regex(/^\d+$/, 'ID deve ser numérico'),
        }),
    }),

    // Contas/Campanhas
    accountSelect: z.object({
        body: z.object({
            account_id: z.string().min(1, 'Account ID é obrigatório'),
        }),
    }),

    campaignMetrics: z.object({
        query: z.object({
            date_preset: z.enum([
                'today', 'yesterday', 'last_7d', 'last_30d',
                'this_month', 'last_month', 'maximum'
            ]).optional(),
            campaign_ids: z.string().optional(), // CSV
        }),
    }),

    // Métricas em lote
    batchMetrics: z.object({
        query: z.object({
            campaign_ids: z.string().min(1, 'campaign_ids é obrigatório (CSV)'),
            date_preset: z.enum([
                'today', 'yesterday', 'last_7d', 'last_30d',
                'this_month', 'last_month', 'maximum'
            ]).optional(),
        }),
    }),

    // IA Analysis
    aiAnalysis: z.object({
        body: z.object({
            account_id: z.string().min(1, 'Account ID é obrigatório'),
            account_name: z.string().optional(),
            period: z.enum([
                'today', 'yesterday', 'last_7d', 'last_30d',
                'this_month', 'last_month', 'maximum'
            ]).default('last_30d'),
        }),
    }),

    // Chat
    chatMessage: z.object({
        body: z.object({
            session_id: z.number().int().positive().optional(),
            message: z.string().min(1, 'Mensagem é obrigatória').max(10000),
            account_id: z.string().optional(),
            period: z.string().optional(),
            execution_id: z.number().int().positive().optional(),
        }),
    }),

    chatSessionId: z.object({
        params: z.object({
            id: z.string().regex(/^\d+$/, 'ID deve ser numérico'),
        }),
    }),

    // Webhook
    webhookVerify: z.object({
        query: z.object({
            'hub.mode': z.string().optional(),
            'hub.verify_token': z.string().optional(),
            'hub.challenge': z.string().optional(),
        }),
    }),
};

/**
 * Helper para combinar múltiplos schemas (body + query + params)
 */
export function validateAll(...schemaEntries) {
    return (req, res, next) => {
        for (const [source, schema] of schemaEntries) {
            const data = req[source];
            const result = schema.safeParse(data);
            if (!result.success) {
                const issues = result.error.issues.map(i => ({
                    path: `${source}.${i.path.join('.')}`,
                    message: i.message,
                }));
                throw new ValidationError('Dados de entrada inválidos', issues);
            }
            req[source] = result.data;
        }
        next();
    };
}