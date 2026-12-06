/**
 * Campaigns routes - GET /api/campaigns, GET /api/campaigns/:id/metrics
 * Extraído fielmente de server.js original (linhas 1070-1223)
 * Relative paths - mounted at /api/campaigns
 */

import express from 'express';
import {
    getActiveAccessToken,
    getActiveCredential,
    updateCredential,
} from '../database/connection.js';
import { fetchCampaigns, fetchCampaignMetrics } from '../utils/metaApi.js';

const router = express.Router();

// GET /api/campaigns - List campaigns from Meta
router.get('/', async (req, res) => {
    const accessToken = getActiveAccessToken();
    const activeCred = getActiveCredential();
    // account_id must come from query param (selected by user) or from credential
    const accountId = req.query.account_id || activeCred?.account_id;

    if (!accessToken || !activeCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial válida configurada',
            message: 'Configure um Access Token válido nas Configurações'
        });
    }

    if (!accountId) {
        return res.status(400).json({
            success: false,
            error: 'Nenhuma conta de anúncios selecionada',
            message: 'Selecione uma conta no dashboard ou nas configurações'
        });
    }

    try {
        const campaigns = await fetchCampaigns(accessToken, accountId);
        res.json({
            success: true,
            count: campaigns.length,
            campaigns: campaigns.map(c => ({
                id: c.id,
                name: c.name,
                objective: c.objective,
                status: c.status,
                buying_type: c.buying_type,
                daily_budget: c.daily_budget ? parseFloat(c.daily_budget) / 100 : 0,
                lifetime_budget: c.lifetime_budget ? parseFloat(c.lifetime_budget) / 100 : 0,
                budget_remaining: c.budget_remaining ? parseFloat(c.budget_remaining) / 100 : 0,
                start_time: c.start_time,
                stop_time: c.stop_time,
                created_time: c.created_time,
                updated_time: c.updated_time,
                account_id: accountId
            })),
            source: 'meta_api',
            account_id: accountId
        });
    } catch (error) {
        console.error('Erro ao buscar campanhas:', error.message);

        // Check if it's a token error
        const isTokenError = error.message.includes('Invalid OAuth access token') ||
                            error.message.includes('expired') ||
                            error.message.includes('invalid_token');

        if (isTokenError) {
            updateCredential(activeCred.id, { is_valid: 0 });
            return res.status(401).json({
                success: false,
                error: 'Token expirado ou inválido',
                message: 'O Access Token expirou ou foi revogado. Por favor, reconfigure nas Configurações.',
                requires_reauth: true
            });
        }

        return res.status(500).json({
            success: false,
            error: 'Erro ao buscar campanhas',
            details: error.message
        });
    }
});

// GET /api/campaigns/:id/metrics - Get campaign metrics from Meta
router.get('/:id/metrics', async (req, res) => {
    const accessToken = getActiveAccessToken();
    const activeCred = getActiveCredential();
    const campaignId = req.params.id;
    const datePreset = req.query.date_preset || 'last_30d';

    if (!accessToken || !activeCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial válida configurada',
            message: 'Configure um Access Token válido nas Configurações'
        });
    }

    try {
        const metrics = await fetchCampaignMetrics(accessToken, campaignId, datePreset);

        if (!metrics) {
            return res.status(404).json({
                success: false,
                error: 'Métricas não encontradas para esta campanha',
                campaign_id: campaignId
            });
        }

        // Parse actions for conversions
        let conversions = 0;
        let cpa = 0;
        if (metrics.actions) {
            const purchaseAction = metrics.actions.find(a => a.action_type === 'purchase' || a.action_type === 'lead');
            if (purchaseAction) {
                conversions = parseInt(purchaseAction.value);
            }
        }
        if (metrics.cost_per_conversion) {
            cpa = parseFloat(metrics.cost_per_conversion);
        }

        res.json({
            success: true,
            campaign_id: campaignId,
            metrics: {
                impressions: parseInt(metrics.impressions || 0),
                clicks: parseInt(metrics.clicks || 0),
                spend: parseFloat(metrics.spend || 0),
                ctr: parseFloat(metrics.ctr || 0),
                cpc: parseFloat(metrics.cpc || 0),
                cpm: parseFloat(metrics.cpm || 0),
                reach: parseInt(metrics.reach || 0),
                frequency: parseFloat(metrics.frequency || 0),
                conversions: conversions,
                cpa: cpa
            },
            source: 'meta_api',
            date_preset: datePreset
        });
    } catch (error) {
        console.error('Erro ao buscar métricas:', error.message);

        // Check if it's a token error
        const isTokenError = error.message.includes('Invalid OAuth access token') ||
                            error.message.includes('expired') ||
                            error.message.includes('invalid_token');

        if (isTokenError) {
            updateCredential(activeCred.id, { is_valid: 0 });
            return res.status(401).json({
                success: false,
                error: 'Token expirado ou inválido',
                message: 'O Access Token expirou ou foi revogado. Por favor, reconfigure nas Configurações.',
                requires_reauth: true
            });
        }

        return res.status(500).json({
            success: false,
            error: 'Erro ao buscar métricas',
            details: error.message
        });
    }
});

export default router;
