/**
 * Ads routes - GET /api/ads (batch fetch ads with insights for a campaign)
 * Extraído fielmente de server.js original (linhas 1226-1314)
 * Relative paths - mounted at /api/ads
 */

import express from 'express';
import {
    getActiveAccessToken,
    getActiveCredential,
    updateCredential,
} from '../database/connection.js';
import { fetchAds, fetchAdInsights } from '../utils/metaApi.js';

const router = express.Router();

// GET /api/ads - List ads for a campaign
router.get('/', async (req, res) => {
    const accessToken = getActiveAccessToken();
    const activeCred = getActiveCredential();
    const { campaign_id } = req.query;
    const datePreset = req.query.date_preset || 'last_30d';

    if (!accessToken || !activeCred) {
        return res.status(401).json({
            success: false,
            error: 'Nenhuma credencial válida configurada',
            message: 'Configure um Access Token válido nas Configurações'
        });
    }

    if (!campaign_id) {
        return res.status(400).json({
            success: false,
            error: 'campaign_id query parameter is required'
        });
    }

    try {
        const ads = await fetchAds(accessToken, campaign_id);

        // Fetch insights for each ad
        const adsWithInsights = await Promise.all(ads.map(async (ad) => {
            const insights = await fetchAdInsights(accessToken, ad.id, datePreset).catch(() => null);

            let conversions = 0;
            let cpa = 0;
            if (insights?.actions) {
                const purchaseAction = insights.actions.find(a => a.action_type === 'purchase' || a.action_type === 'lead');
                if (purchaseAction) conversions = parseInt(purchaseAction.value);
            }
            if (insights?.cost_per_conversion) {
                cpa = parseFloat(insights.cost_per_conversion);
            }

            return {
                id: ad.id,
                name: ad.name,
                status: ad.status,
                creative: ad.creative ? { id: ad.creative.id, name: ad.creative.name, thumbnail_url: ad.creative.thumbnail_url } : null,
                adset: ad.adset ? { id: ad.adset.id, name: ad.adset.name } : null,
                impressions: parseInt(insights?.impressions || 0),
                clicks: parseInt(insights?.clicks || 0),
                spend: parseFloat(insights?.spend || 0),
                ctr: parseFloat(insights?.ctr || 0),
                cpc: parseFloat(insights?.cpc || 0),
                cpm: parseFloat(insights?.cpm || 0),
                reach: parseInt(insights?.reach || 0),
                conversions,
                cpa
            };
        }));

        res.json({
            success: true,
            campaign_id,
            count: adsWithInsights.length,
            ads: adsWithInsights,
            source: 'meta_api',
            date_preset: datePreset
        });
    } catch (error) {
        console.error('Erro ao buscar anúncios:', error.message);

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
            error: 'Erro ao buscar anúncios',
            details: error.message
        });
    }
});

export default router;
