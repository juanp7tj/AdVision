/**
 * NVIDIA credentials routes - CRUD + validate (never expose api_key in list)
 * Extraído fielmente de server.js original (linhas 883-1007)
 * Relative paths - mounted at /api/nvidia/credentials
 */

import express from 'express';
import {
    getActiveNvidiaCredential,
    addNvidiaCredential,
} from '../database/connection.js';
import { getDb } from '../database/connection.js';
import { validateNvidiaApiKey } from '../utils/nvidiaApi.js';

const router = express.Router();

// POST /api/nvidia/credentials - Save NVIDIA API credentials
router.post('/', async (req, res) => {
    const { api_key, api_id, model, name, skip_validation } = req.body;

    console.log('NVIDIA Credentials received:', {
        api_key: api_key ? '***' + api_key.slice(-10) : null,
        api_id,
        model,
        name,
        skip_validation
    });

    if (!api_key) {
        return res.status(400).json({ success: false, error: 'API Key NVIDIA é obrigatória' });
    }

    let validation = { valid: true, models_count: 0 };

    // Optionally validate API key with NVIDIA (skip if requested)
    if (!skip_validation) {
        validation = await validateNvidiaApiKey(api_key, model || 'nvidia/nemotron-3-ultra-550b-a55b', api_id || null);

        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                error: validation.error,
                details: validation.details,
                hint: 'Defina skip_validation=true para salvar sem validar'
            });
        }
    }

    try {
        const cred = addNvidiaCredential({
            api_key,
            api_id: api_id || null,
            model: model || 'nvidia/nemotron-3-ultra-550b-a55b',
            name: name || 'NVIDIA AI Principal'
        }, req.user ? req.user.id : null);

        res.json({
            success: true,
            message: skip_validation
                ? 'Credenciais NVIDIA salvas (validação pulada - será validada no uso)'
                : 'Credenciais NVIDIA validadas e salvas com sucesso!',
            credential: {
                id: cred.id,
                name: cred.name,
                model: cred.model,
                models_count: validation.models_count
            }
        });
    } catch (error) {
        console.error('Erro ao salvar credencial NVIDIA:', error);
        res.status(500).json({ success: false, error: 'Erro ao salvar credencial', details: error.message });
    }
});

// GET /api/nvidia/credentials - List NVIDIA credentials (without API keys)
router.get('/', (req, res) => {
    const credentials = getDb().prepare('SELECT id, name, model, is_active, created_at FROM nvidia_credentials ORDER BY created_at DESC').all();
    res.json({
        count: credentials.length,
        credentials: credentials.map(cred => ({
            id: cred.id.toString(),
            name: cred.name,
            model: cred.model,
            is_active: cred.is_active === 1,
            created_at: cred.created_at
        }))
    });
});

// DELETE /api/nvidia/credentials/:id - Delete NVIDIA credential
router.delete('/:id', (req, res) => {
    const id = req.params.id;
    const result = getDb().prepare('DELETE FROM nvidia_credentials WHERE id = ?').run(id);

    if (result.changes > 0) {
        res.json({ success: true, message: 'Credencial NVIDIA removida' });
    } else {
        res.status(404).json({ success: false, error: 'Credencial não encontrada' });
    }
});

// POST /api/nvidia/validate - Validate NVIDIA API connection (uses ACTIVE credential)
// Protected endpoint (original fica abaixo do requireAuth) - mounted in app.js
export async function handleNvidiaValidate(req, res) {
    const nvidiaCred = getActiveNvidiaCredential();

    if (!nvidiaCred) {
        return res.status(401).json({
            success: false,
            valid: false,
            error: 'Nenhuma credencial NVIDIA configurada',
            message: 'Configure a API Key NVIDIA nas Configurações'
        });
    }

    try {
        const validation = await validateNvidiaApiKey(nvidiaCred.api_key, nvidiaCred.model, nvidiaCred.api_id || null);

        if (validation.valid) {
            res.json({
                success: true,
                valid: true,
                model: validation.model,
                models_count: validation.models_count
            });
        } else {
            res.status(401).json({
                success: false,
                valid: false,
                error: validation.error,
                details: validation.details
            });
        }
    } catch (error) {
        console.error('Erro ao validar NVIDIA:', error);
        res.status(500).json({
            success: false,
            valid: false,
            error: 'Erro ao validar conexão NVIDIA',
            details: error.message
        });
    }
}

export default router;
