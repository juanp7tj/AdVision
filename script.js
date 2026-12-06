// =======================================================
// ADVISION - Main Script
// =======================================================

const config = {
    apiUrl: window.location.origin
};

const state = {
    currentPage: 'dashboard',
    campaigns: [],
    accounts: [],
    ads: [],
    credentials: [],
    metrics: {},
    selectedAccountId: null,
    selectedAccountName: null
};

document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

async function initializeApp() {
    setupSidebar();
    setupModal();
    setupPageNavigation();
    setupAccountSelectors();
    setupLogin();

        const authenticated = await ensureAuthenticated();
    if (!authenticated) return; // overlay de login visível; app inicializa pós-reload

    await loadSavedCredentials();
    await checkConnectionStatus();
    
    // Restore selected account from localStorage
    const savedAccount = localStorage.getItem('advision_selected_account');
    if (savedAccount) {
        state.selectedAccountId = savedAccount;
    }
    
    // Ensure dashboard is active on initial load
    const hash = window.location.hash.slice(1);
    if (!hash) {
        navigateToPage('dashboard');
    }
    
    await loadDashboardData();
}

function setupAccountSelectors() {
    // Dashboard account selector
    const dashboardSelector = document.getElementById('account-selector');
    if (dashboardSelector) {
        dashboardSelector.addEventListener('change', async (e) => {
            await selectAccount(e.target.value);
            await loadDashboardData();
        });
    }
    
    // Campaigns page account selector
    const campaignsSelector = document.getElementById('account-selector-campaigns');
    if (campaignsSelector) {
        campaignsSelector.addEventListener('change', async (e) => {
            await selectAccount(e.target.value);
            await loadAllCampaigns();
        });
    }
    
    // Analytics page account selector
    const analyticsSelector = document.getElementById('account-selector-analytics');
    if (analyticsSelector) {
        analyticsSelector.addEventListener('change', async (e) => {
            await selectAccount(e.target.value);
            await loadAnalyticsData();
        });
    }
    
    // Period selector change - reload metrics (Dashboard)
    const periodSelector = document.getElementById('period-selector');
    if (periodSelector) {
        periodSelector.addEventListener('change', async () => {
            if (state.selectedAccountId) {
                await loadCampaignMetrics();
                updateKPIs();
                updateCharts();
                updateCampaignsTable();
            }
        });
    }

    // Period selector change - reload metrics (Campaigns page)
    const periodSelectorCampaigns = document.getElementById('period-selector-campaigns');
    if (periodSelectorCampaigns) {
        periodSelectorCampaigns.addEventListener('change', async () => {
            if (state.selectedAccountId) {
                await loadCampaignMetrics();
                // Update the campaigns page table
                const tbody = document.getElementById('all-campaigns-table-body');
                if (tbody) {
                    await loadAllCampaigns();
                }
            }
        });
    }
}

function setupSidebar() {
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.dataset.page;
            navigateToPage(page);
        });
    });
}

function setupPageNavigation() {
    window.addEventListener('hashchange', () => {
        const hash = window.location.hash.slice(1);
        if (hash) {
            navigateToPage(hash);
        }
    });
    
    const hash = window.location.hash.slice(1);
    if (hash) {
        navigateToPage(hash);
    }
}

function navigateToPage(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));
    
    const pageEl = document.getElementById(`page-${page}`);
    const menuItem = document.querySelector(`.menu-item[data-page="${page}"]`);
    
    if (pageEl) pageEl.classList.add('active');
    if (menuItem) menuItem.classList.add('active');
    
    state.currentPage = page;
    window.location.hash = page;
    
    loadPageData(page);
}

async function loadPageData(page) {
    switch(page) {
        case 'dashboard':
            await loadDashboardData();
            break;
        case 'campaigns':
            await loadAllCampaigns();
            break;
        case 'analytics':
            await loadAnalyticsData();
            break;
        case 'reports':
            await loadReportsList();
            break;
        case 'settings':
            await loadSettings();
            break;
        case 'chat':
            await loadChatPage();
            break;
    }
}

function setupModal() {
    const modal = document.getElementById('credentials-modal');
    const connectBtn = document.getElementById('connect-btn');
    const closeBtn = document.getElementById('close-modal');
    const form = document.getElementById('credentials-form');
    const saveSettingsBtn = document.getElementById('save-settings-btn');
    const saveNvidiaSettingsBtn = document.getElementById('save-nvidia-settings-btn');
    
    if (connectBtn) {
        connectBtn.addEventListener('click', () => {
            modal.classList.add('active');
            modal.style.display = 'flex';
        });
    }
    
    if (closeBtn) {
        closeBtn.addEventListener('click', closeModal);
    }
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });
    
    if (form) {
        form.addEventListener('submit', submitCredentials);
    }
    
    // Handle save settings button
    if (saveSettingsBtn) {
        saveSettingsBtn.addEventListener('click', saveSettings);
    }
    
    // Handle save NVIDIA settings button
    if (saveNvidiaSettingsBtn) {
        saveNvidiaSettingsBtn.addEventListener('click', saveNvidiaSettings);
    }
    
    // Handle AI analysis button
    const aiAnalysisBtn = document.getElementById('generate-ai-analysis-btn');
    if (aiAnalysisBtn) {
        aiAnalysisBtn.addEventListener('click', generateAIAnalysis);
    }
}

async function saveSettings() {
    const accessToken = document.getElementById('settings-access-token').value;
    const appId = document.getElementById('settings-app-id').value;
    const accountId = document.getElementById('settings-account-id').value;
    const name = document.getElementById('settings-cred-name').value || 'Conta Principal';
    
    if (!accessToken) {
        showNotification('Access Token é obrigatório', 'error');
        return;
    }
    
    // Backend espera snake_case
    const credentials = {
        access_token: accessToken,
        app_id: appId,
        account_id: accountId,
        name
    };
    
    try {
        const response = await authFetch(`${config.apiUrl}/webhook/meta-credentials`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(credentials)
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Secrets NÃO vão para localStorage — o servidor guarda criptografado (Fase 02)
            localStorage.setItem('advision_account_id', accountId);
            localStorage.setItem('advision_cred_name', name);
            localStorage.removeItem('advision_access_token'); // limpa exposição legada
            
            showNotification(`Configurações salvas! ${data.credential?.accounts_count || 0} conta(s) encontrada(s).`, 'success');
            await loadSavedCredentials();
            await checkConnectionStatus();
            await loadAccounts(); // Load accounts from the new credential
            await loadDashboardData();
        } else {
            showNotification(data.error || data.message || 'Erro ao salvar configurações', 'error');
            if (data.details) {
                console.error('Detalhes do erro:', data.details);
            }
        }
    } catch (error) {
        console.error('Erro ao salvar configurações:', error);
        showNotification('Erro de conexão com o servidor', 'error');
    }
}



async function saveNvidiaSettings() {
    const apiKey = document.getElementById('settings-nvidia-api-key').value;
    const apiId = document.getElementById('settings-nvidia-api-id').value;
    const model = document.getElementById('settings-nvidia-model').value;
    const name = document.getElementById('settings-nvidia-name').value || 'NVIDIA AI Principal';
    
    if (!apiKey) {
        showNotification('API Key NVIDIA é obrigatória', 'error');
        return;
    }
    
    const nvidiaConfig = {
        api_key: apiKey,
        api_id: apiId || null,
        model: model,
        name: name
    };
    
    const btn = document.getElementById('save-nvidia-settings-btn');
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Salvando...';
    
    try {
        const response = await authFetch(config.apiUrl + '/api/nvidia/credentials', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(nvidiaConfig)
        });
        
        const data = await response.json();
        
        if (data.success) {
            localStorage.setItem('advision_nvidia_model', model);
            localStorage.setItem('advision_nvidia_name', name);
            
            showNotification('Configuração NVIDIA salva com sucesso!', 'success');
            await validateNvidiaConnection();
        } else {
            showNotification(data.error || 'Erro ao salvar configuração NVIDIA', 'error');
            if (data.details) console.error('Detalhes:', data.details);
        }
    } catch (error) {
        console.error('Erro ao salvar configuração NVIDIA:', error);
        showNotification('Erro de conexão com o servidor', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = originalText;
    }
}

async function validateNvidiaConnection() {
    const statusDiv = document.getElementById('nvidia-connection-status');
    const icon = document.getElementById('nvidia-status-icon');
    const text = document.getElementById('nvidia-status-text');
    
    if (!statusDiv || !icon || !text) return;
    
    statusDiv.style.display = 'block';
    statusDiv.style.background = 'rgba(121, 0, 255, 0.1)';
    statusDiv.style.border = '1px solid var(--purple-primary)';
    icon.textContent = '⏳';
    text.textContent = 'Validando conexão com NVIDIA API...';
    
    try {
        const response = await authFetch(config.apiUrl + '/api/nvidia/validate', {
            method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.valid) {
            statusDiv.style.background = 'rgba(163, 255, 18, 0.1)';
            statusDiv.style.border = '1px solid var(--neon-green)';
            icon.textContent = '✅';
            text.textContent = 'Conectado! Modelo: ' + data.model + ' • ' + data.models_count + ' modelos disponíveis';
            
            const aiBtn = document.getElementById('generate-ai-analysis-btn');
            if (aiBtn) aiBtn.style.display = 'inline-flex';
        } else {
            statusDiv.style.background = 'rgba(255, 107, 107, 0.1)';
            statusDiv.style.border = '1px solid #FF6B6B';
            icon.textContent = '❌';
            text.textContent = 'Erro: ' + (data.error || 'Conexão falhou');
            
            const aiBtn = document.getElementById('generate-ai-analysis-btn');
            if (aiBtn) aiBtn.style.display = 'none';
        }
    } catch (error) {
        console.error('Erro ao validar NVIDIA:', error);
        statusDiv.style.background = 'rgba(255, 107, 107, 0.1)';
        statusDiv.style.border = '1px solid #FF6B6B';
        icon.textContent = '❌';
        text.textContent = 'Erro de conexão com o servidor';
    }
}

function closeModal() {
    const modal = document.getElementById('credentials-modal');
    modal.classList.remove('active');
    setTimeout(() => {
        modal.style.display = 'none';
    }, 300);
}

async function submitCredentials(e) {
    e.preventDefault();
    
    const submitBtn = document.getElementById('submit-credentials');
    if (submitBtn) submitBtn.disabled = true;
    
    // Backend espera snake_case
    const credentials = {
        access_token: document.getElementById('access-token').value,
        app_id: document.getElementById('app-id').value,
        account_id: document.getElementById('account-id').value,
        name: document.getElementById('cred-name').value || 'Conta Principal'
    };
    
    try {
        const response = await authFetch(`${config.apiUrl}/webhook/meta-credentials`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(credentials)
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification(`Credenciais salvas! ${data.credential?.accounts_count || 0} conta(s) encontrada(s).`, 'success');
            closeModal();
            document.getElementById('credentials-form').reset();
            await loadSavedCredentials();
            await checkConnectionStatus();
            await loadAccounts();
            await loadDashboardData();
        } else {
            showNotification(data.error || data.message || 'Erro ao salvar credenciais', 'error');
            if (data.details) {
                console.error('Detalhes do erro:', data.details);
            }
        }
    } catch (error) {
        console.error('Erro ao enviar credenciais:', error);
        showNotification('Erro de conexão com o servidor', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

async function loadSavedCredentials() {
    try {
        const response = await authFetch(`${config.apiUrl}/api/credentials`);
        const data = await response.json();
        // Map backend fields to frontend expected fields
        state.credentials = (data.credentials || []).map(cred => ({
            ...cred,
            appId: cred.app_id,
            accountId: cred.account_id,
            isValid: cred.is_valid
        }));
        renderCredentialsList();
    } catch (error) {
        console.error('Erro ao carregar credenciais:', error);
    }
}

function renderCredentialsList() {
    const list = document.getElementById('credentials-list');
    if (!list) return;
    
    if (state.credentials.length === 0) {
        list.innerHTML = '<p style="color: var(--text-secondary); text-align: center; padding: var(--spacing-lg);">Nenhuma credencial configurada</p>';
        return;
    }
    
    list.innerHTML = state.credentials.map(cred => {
        const isValid = cred.isValid !== false;
        return `
            <div class="credentials-card">
                <div class="credentials-info">
                    <h3>${cred.name} ${isValid ? '<span class="status-badge status-active" style="font-size: 0.7rem; margin-left: 8px;">Ativa</span>' : '<span class="status-badge status-paused" style="font-size: 0.7rem; margin-left: 8px;">Inativa</span>'}</h3>
                    <p>App ID: ${cred.appId} • ${cred.accountId || 'Todas as contas'}</p>
                </div>
                <div style="display: flex; gap: 8px;">
                    ${!isValid ? `<button class="btn-submit" onclick="activateCredential('${cred.id}')" style="padding: 4px 12px; font-size: 0.8rem;">Ativar</button>` : ''}
                    <button class="btn-delete" onclick="deleteCredential('${cred.id}')">Remover</button>
                </div>
            </div>
        `;
    }).join('');
}

async function deleteCredential(id) {
    if (!confirm('Tem certeza que deseja remover esta credencial?')) return;
    
    try {
        const response = await authFetch(`${config.apiUrl}/api/credentials/${id}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showNotification('Credencial removida', 'success');
            await loadSavedCredentials();
            await checkConnectionStatus();
            await loadDashboardData();
        }
    } catch (error) {
        console.error('Erro ao remover credencial:', error);
        showNotification('Erro ao remover credencial', 'error');
    }
}

async function activateCredential(id) {
    try {
        const response = await authFetch(`${config.apiUrl}/api/credentials/${id}/activate`, {
            method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Credencial ativada com sucesso!', 'success');
            await loadSavedCredentials();
            await checkConnectionStatus();
            await loadAccounts();
            await loadDashboardData();
        } else {
            showNotification(data.error || 'Erro ao ativar credencial', 'error');
            if (data.details) console.error(data.details);
        }
    } catch (error) {
        console.error('Erro ao ativar credencial:', error);
        showNotification('Erro de conexão com o servidor', 'error');
    }
}

async function checkConnectionStatus() {
    const statusElements = document.querySelectorAll('[id^="connection-status"]');
    // Check for valid (active) credentials
    const hasValidCredentials = state.credentials.some(c => c.isValid !== false);
    
    statusElements.forEach(el => {
        if (el) {
            el.textContent = hasValidCredentials ? 'Conectado' : 'Desconectado';
            el.style.background = hasValidCredentials ? 'var(--neon-weak)' : 'rgba(255, 107, 107, 0.1)';
            el.style.color = hasValidCredentials ? 'var(--neon-green)' : '#FF6B6B';
        }
    });
}

async function loadDashboardData() {
    console.log('[Dashboard] Iniciando carregamento...');
    await loadAccounts();
    console.log('[Dashboard] Contas carregadas:', state.accounts.length);
    
    // Wait for account to be selected (loadAccounts auto-selects first)
    if (!state.selectedAccountId && state.accounts.length > 0) {
        await selectAccount(state.accounts[0].id);
    }
    
    if (!state.selectedAccountId) {
        console.log('[Dashboard] Nenhuma conta selecionada, pulando campanhas');
        updateKPIs();
        updateCharts();
        updateCampaignsTable();
        return;
    }
    
    await loadCampaigns();
    console.log('[Dashboard] Campanhas carregadas:', state.campaigns.length);
    await loadCampaignMetrics();
    console.log('[Dashboard] Métricas carregadas:', Object.keys(state.metrics).length);
    updateKPIs();
    updateCharts();
    updateCampaignsTable();
    console.log('[Dashboard] Renderização completa');
    
    // Load AI analysis for dashboard
    await initDashboardAI();
}

async function loadAccounts() {
    try {
        const response = await authFetch(`${config.apiUrl}/api/accounts`);
        const data = await response.json();
        
        if (!data.success) {
            // Handle auth errors
            if (data.requires_reauth) {
                showNotification(data.message, 'error');
                // Clear selected account since token is invalid
                state.selectedAccountId = null;
                state.selectedAccountName = null;
            }
            state.accounts = [];
            return;
        }
        
        state.accounts = data.accounts || [];
        console.log('[Accounts] Response:', data);
        
        // If we have a previously selected account, verify it still exists
        if (state.selectedAccountId) {
            const stillExists = state.accounts.find(a => a.id === state.selectedAccountId);
            if (!stillExists) {
                state.selectedAccountId = null;
                state.selectedAccountName = null;
            }
        }
        
        // Auto-select first account if none selected and accounts available
        if (!state.selectedAccountId && state.accounts.length > 0) {
            await selectAccount(state.accounts[0].id);
        }
        
        // Update account selectors in UI
        updateAccountSelectors();
        
    } catch (error) {
        console.error('Erro ao carregar contas:', error);
        state.accounts = [];
    }
}

async function selectAccount(accountId) {
    const account = state.accounts.find(a => a.id === accountId);
    if (!account) {
        console.error('Conta não encontrada:', accountId);
        return false;
    }
    
    try {
        const response = await authFetch(`${config.apiUrl}/api/account/select`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_id: accountId })
        });
        
        const data = await response.json();
        
        if (data.success) {
            state.selectedAccountId = accountId;
            state.selectedAccountName = account.name;
            // Save to localStorage for persistence
            localStorage.setItem('advision_selected_account', accountId);
            console.log('[Account] Selecionada:', account.name, accountId);
            return true;
        } else {
            showNotification(data.message || 'Erro ao selecionar conta', 'error');
            return false;
        }
    } catch (error) {
        console.error('Erro ao selecionar conta:', error);
        showNotification('Erro de conexão ao selecionar conta', 'error');
        return false;
    }
}

function updateAccountSelectors() {
    // Dashboard header account selector
    const dashboardSelector = document.getElementById('account-selector');
    if (dashboardSelector) {
        dashboardSelector.innerHTML = state.accounts.map(acc => 
            `<option value="${acc.id}" ${state.selectedAccountId === acc.id ? 'selected' : ''}>${acc.name}</option>`
        ).join('');
    }
    
    // Campaigns page header account selector
    const campaignsSelector = document.getElementById('account-selector-campaigns');
    if (campaignsSelector) {
        campaignsSelector.innerHTML = state.accounts.map(acc => 
            `<option value="${acc.id}" ${state.selectedAccountId === acc.id ? 'selected' : ''}>${acc.name}</option>`
        ).join('');
    }
    
    // Analytics page header account selector
    const analyticsSelector = document.getElementById('account-selector-analytics');
    if (analyticsSelector) {
        analyticsSelector.innerHTML = state.accounts.map(acc => 
            `<option value="${acc.id}" ${state.selectedAccountId === acc.id ? 'selected' : ''}>${acc.name}</option>`
        ).join('');
    }
    
    // Reports page account selector
    const reportsSelector = document.getElementById('report-account');
    if (reportsSelector) {
        reportsSelector.innerHTML = '<option value="all">Todas as contas</option>' + 
            state.accounts.map(acc => 
                `<option value="${acc.id}" ${state.selectedAccountId === acc.id ? 'selected' : ''}>${acc.name}</option>`
            ).join('');
    }
    
    // Update selected account display
    const displayElements = document.querySelectorAll('#selected-account-name');
    displayElements.forEach(el => {
        el.textContent = state.selectedAccountName || 'Nenhuma conta selecionada';
    });
}

async function loadCampaigns() {
    if (!state.selectedAccountId) {
        console.log('[Campaigns] Nenhuma conta selecionada');
        state.campaigns = [];
        return;
    }
    
    try {
        const response = await authFetch(`${config.apiUrl}/api/campaigns?account_id=${state.selectedAccountId}`);
        const data = await response.json();
        
        if (!data.success) {
            if (data.requires_reauth) {
                showNotification(data.message, 'error');
                state.selectedAccountId = null;
                state.selectedAccountName = null;
            } else {
                showNotification(data.message || 'Erro ao carregar campanhas', 'error');
            }
            state.campaigns = [];
            return;
        }
        
        state.campaigns = data.campaigns || [];
        console.log('[Campaigns] Response:', data);
    } catch (error) {
        console.error('Erro ao carregar campanhas:', error);
        state.campaigns = [];
    }
}

async function loadCampaignMetrics() {
    // Get date preset from period selector (check Dashboard, Campaigns, and Analytics pages)
    const periodSelectorDashboard = document.getElementById('period-selector');
    const periodSelectorCampaigns = document.getElementById('period-selector-campaigns');
    const periodSelectorAnalytics = document.getElementById('period-selector-analytics');
    const periodSelector = periodSelectorDashboard || periodSelectorCampaigns || periodSelectorAnalytics;
    const datePreset = periodSelector ? periodSelector.value : 'maximum';
    
    // Map UI period to Meta API date_preset
    const datePresetMap = {
        '7d': 'last_7d',
        '30d': 'last_30d',
        '90d': 'last_90d',
        'maximum': 'maximum',
        'custom': 'last_30d' // default for custom
    };
    const metaDatePreset = datePresetMap[datePreset] || 'last_30d';
    
    let hasAnyMetrics = false;
    let hasNoDataForPeriod = false;
    
    for (const campaign of state.campaigns) {
        try {
            const response = await authFetch(`${config.apiUrl}/api/campaigns/${campaign.id}/metrics?date_preset=${metaDatePreset}`);
            
            // Handle 404 (no data for this period) gracefully - don't spam console
            if (response.status === 404) {
                hasNoDataForPeriod = true;
                continue;
            }
            
            const data = await response.json();
            
            if (!data.success) {
                if (data.requires_reauth) {
                    showNotification(data.message, 'error');
                    state.selectedAccountId = null;
                    state.selectedAccountName = null;
                }
                continue;
            }
            
            if (data.metrics) {
                state.metrics[campaign.id] = data.metrics;
                hasAnyMetrics = true;
            }
        } catch (error) {
            console.error(`Erro ao carregar métricas da campanha ${campaign.id}:`, error);
        }
    }
    
    // Show helpful message if no data for selected period
    if (!hasAnyMetrics && hasNoDataForPeriod && state.campaigns.length > 0) {
        console.log(`[Metrics] Nenhum dado para o período "${datePreset}". As campanhas são de 2024 - use "Máximo (todo histórico)" para ver os dados.`);
        // Could show a toast notification here if desired
    }
}

function getMetrics(campaignId) {
    return state.metrics[campaignId] || { 
        impressions: 0, clicks: 0, spend: 0, ctr: 0, cpc: 0, cpm: 0, reach: 0, conversions: 0, cpa: 0 
    };
}

function updateKPIs() {
    console.log('[KPIs] Calculando KPIs...');
    console.log('[KPIs] state.campaigns:', state.campaigns.length);
    console.log('[KPIs] state.metrics:', state.metrics);
    
    const totalSpend = state.campaigns.reduce((sum, c) => sum + (getMetrics(c.id).spend || 0), 0);
    const totalImpressions = state.campaigns.reduce((sum, c) => sum + (getMetrics(c.id).impressions || 0), 0);
    const totalClicks = state.campaigns.reduce((sum, c) => sum + (getMetrics(c.id).clicks || 0), 0);
    const totalReach = state.campaigns.reduce((sum, c) => sum + (getMetrics(c.id).reach || 0), 0);
    const totalConversions = state.campaigns.reduce((sum, c) => sum + (getMetrics(c.id).conversions || 0), 0);
    
    console.log('[KPIs] Totais:', { totalSpend, totalImpressions, totalClicks, totalReach, totalConversions });
    
    const ctr = totalImpressions > 0 ? (totalClicks / totalImpressions * 100).toFixed(2) : 0;
    const cpc = totalClicks > 0 ? (totalSpend / totalClicks).toFixed(2) : 0;
    const cpm = totalImpressions > 0 ? (totalSpend / totalImpressions * 1000).toFixed(2) : 0;
    
    console.log('[KPIs] Atualizando DOM...');
    setText('kpi-spend', formatCurrency(totalSpend));
    setText('kpi-impressions', formatNumber(totalImpressions));
    setText('kpi-clicks', formatNumber(totalClicks));
    setText('kpi-reach', formatNumber(totalReach));
    setText('kpi-ctr', `${ctr}%`);
    setText('kpi-cpc', formatCurrency(cpc));
    setText('kpi-cpm', formatCurrency(cpm));
    setText('kpi-conversions', formatNumber(totalConversions));
    console.log('[KPIs] DOM atualizado');
    
    // Mock change indicators
    document.querySelectorAll('.card-subtext[id$="-change"]').forEach(el => {
        el.textContent = '+12.5% vs período anterior';
        el.style.color = 'var(--neon-green)';
    });
}

function updateCharts() {
    const chartContainer = document.getElementById('performance-chart');
    const spendChart = document.getElementById('spend-distribution-chart');
    
    if (!chartContainer || !spendChart) return;
    
    const campaigns = state.campaigns.slice(0, 8);
    if (campaigns.length === 0) {
        chartContainer.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📊</div><p>Nenhum dado disponível</p></div>';
        spendChart.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📈</div><p>Nenhum dado disponível</p></div>';
        return;
    }
    
    // Metric configs
    const metricsConfig = [
        { key: 'spend', label: 'Investimento', color: '#7900FF', format: v => formatCurrency(v), short: 'R$' },
        { key: 'impressions', label: 'Impressões', color: '#A3FF12', format: v => formatNumber(v), short: 'k' },
        { key: 'clicks', label: 'Cliques', color: '#FF6B35', format: v => formatNumber(v), short: 'k' },
        { key: 'conversions', label: 'Conversões', color: '#4B16B8', format: v => formatNumber(v), short: '' }
    ];
    
    // Render grouped bar chart
    renderGroupedBarChart(chartContainer, campaigns, metricsConfig);
    
    // Render spend distribution doughnut
    renderDoughnutChart(spendChart, campaigns);
}

function renderGroupedBarChart(container, campaigns, metricsConfig) {
    const data = campaigns.map(c => ({
        name: c.name,
        metrics: metricsConfig.map(mc => getMetrics(c.id)[mc.key] || 0)
    }));
    
    // Find max value per metric for scaling
    const maxValues = metricsConfig.map((mc, i) => 
        Math.max(...data.map(d => d.metrics[i]), 1)
    );
    
    const padding = { top: 20, right: 120, bottom: 60, left: 70 };
    const width = Math.max(800, campaigns.length * 100);
    const height = 380;
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    
    const groupWidth = chartWidth / campaigns.length;
    const barWidth = groupWidth / (metricsConfig.length + 1);
    const spacing = groupWidth / (metricsConfig.length + 1) * 0.1;
    
    // Colors for SVG (CSS vars don't work in inline SVG)
    const C_BORDER = '#29213D';
    const C_TEXT_SECONDARY = '#A5A1B5';
    const C_WHITE = '#F5F5FA';
    
    let svg = `
        <svg width="${width}" height="${height}" style="width: 100%; height: 100%; font-family: 'Segoe UI', system-ui, sans-serif;">
            <defs>
                <linearGradient id="gridGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="rgba(121, 0, 255, 0.08)"/>
                    <stop offset="100%" stop-color="rgba(163, 255, 18, 0.08)"/>
                </linearGradient>
                <filter id="barGlow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="3" result="blur"/>
                    <feMerge>
                        <feMergeNode in="blur"/>
                        <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                </filter>
            </defs>
            
            <!-- Y Axis Gridlines -->
            <g class="gridlines" stroke="${C_BORDER}" stroke-width="0.5" stroke-dasharray="4,4">
    `;
    
    // Y-axis gridlines and labels
    const yTicks = 5;
    for (let i = 0; i <= yTicks; i++) {
        const y = padding.top + (chartHeight / yTicks) * i;
        svg += `<line x1="${padding.left}" y1="${y}" x2="${padding.left + chartWidth}" y2="${y}"/>`;
        const labelY = y - 4;
        // We'll add labels for the primary metric (spend)
        if (i > 0) {
            const value = maxValues[0] * (1 - i / yTicks);
            svg += `<text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" font-size="11" fill="${C_TEXT_SECONDARY}">${formatCurrency(value)}</text>`;
        }
    }
    
    svg += `
            </g>
            
            <!-- Y Axis Line -->
            <line x1="${padding.left}" y1="${padding.top}" x2="${padding.left}" y2="${padding.top + chartHeight}" 
                  stroke="${C_BORDER}" stroke-width="1"/>
            
            <!-- X Axis Line -->
            <line x1="${padding.left}" y1="${padding.top + chartHeight}" x2="${padding.left + chartWidth}" y2="${padding.top + chartHeight}" 
                  stroke="${C_BORDER}" stroke-width="1"/>
            
            <!-- Bars -->
            <g class="bars">
    `;
    
    // Draw grouped bars
    data.forEach((campaign, ci) => {
        const groupCenterX = padding.left + ci * groupWidth + groupWidth / 2;
        const startX = groupCenterX - (barWidth * metricsConfig.length + spacing * (metricsConfig.length - 1)) / 2;
        
        const shortName = campaign.name.length > 14 ? campaign.name.substring(0, 14) + '…' : campaign.name;
        
        metricsConfig.forEach((mc, mi) => {
            const value = campaign.metrics[mi];
            const barHeight = maxValues[mi] > 0 ? (value / maxValues[mi]) * chartHeight : 0;
            const x = startX + mi * (barWidth + spacing);
            const y = padding.top + chartHeight - barHeight;
            
            svg += `
                <g class="bar-group" data-campaign="${campaign.name}" data-metric="${mc.label}" data-value="${mc.format(value)}" 
                   style="cursor: pointer;"
                   onmouseover="showBarTooltip(this, '${mc.label}', '${mc.format(value)}', '${mc.color}')"
                   onmouseout="hideBarTooltip()">
                    <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" 
                          fill="${mc.color}" 
                          rx="4" ry="4"
                          filter="url(#barGlow)"
                          style="transition: opacity 0.2s; transform-origin: bottom center;"/>
                    <animateTransform 
                        attributeName="transform" 
                        type="scale" 
                        from="0,1" 
                        to="1,1" 
                        dur="0.6s" 
                        begin="${ci * 0.1 + mi * 0.05}s" 
                        fill="freeze"
                        easing="ease-out"/>
                </g>
            `;
        });
        
        // X-axis label (campaign name)
        svg += `
            <text x="${groupCenterX}" y="${padding.top + chartHeight + 18}" 
                  text-anchor="middle" font-size="10" fill="${C_TEXT_SECONDARY}" 
                  style="max-width: ${groupWidth}px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"
                  transform="rotate(-30, ${groupCenterX}, ${padding.top + chartHeight + 18})">
                ${shortName}
            </text>
        `;
    });
    
    svg += `
            </g>
            
            <!-- Legend -->
            <g class="legend" transform="translate(${padding.left + chartWidth + 20}, ${padding.top + 20})">
    `;
    
    metricsConfig.forEach((mc, i) => {
        const y = i * 24;
        svg += `
            <g style="cursor: pointer;" onclick="toggleMetric('${mc.key}')">
                <rect x="0" y="${y}" width="14" height="14" rx="3" fill="${mc.color}" filter="url(#barGlow)"/>
                <text x="20" y="${y + 10}" font-size="12" fill="${C_WHITE}" font-weight="500">${mc.label}</text>
            </g>
        `;
    });
    
    svg += `
            </g>
        </svg>
    `;
    
    container.innerHTML = svg;
}

function renderDoughnutChart(container, campaigns) {
    const data = campaigns.map(c => ({
        name: c.name,
        spend: getMetrics(c.id).spend || 0
    })).filter(d => d.spend > 0).sort((a, b) => b.spend - a.spend);
    
    const total = data.reduce((sum, d) => sum + d.spend, 0);
    if (total === 0) {
        container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📈</div><p>Sem investimento no período</p></div>';
        return;
    }
    
    const colors = ['#7900FF', '#A3FF12', '#FF6B35', '#4B16B8', '#00D4AA', '#FFD700', '#FF3366', '#66CCFF'];
    const radius = 90;
    const strokeWidth = 18;
    
    // Colors for SVG
    const C_WHITE = '#F5F5FA';
    const C_TEXT_SECONDARY = '#A5A1B5';
    
    let svg = `
        <svg width="100%" height="100%" viewBox="0 0 400 380" style="font-family: 'Segoe UI', system-ui, sans-serif;" preserveAspectRatio="xMidYMid meet">
            <defs>
                <filter id="segmentGlow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="4" result="blur"/>
                    <feMerge>
                        <feMergeNode in="blur"/>
                        <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                </filter>
            </defs>
            
            <!-- Center total -->
            <text x="200" y="175" text-anchor="middle" font-size="28" font-weight="700" fill="${C_WHITE}" font-family="'Space Grotesk', 'Segoe UI', sans-serif;">
                ${formatCurrency(total)}
            </text>
            <text x="200" y="200" text-anchor="middle" font-size="12" fill="${C_TEXT_SECONDARY}">Investimento Total</text>
            
            <!-- Doughnut segments -->
            <g transform="translate(200, 185)">
    `;
    
    let cumulativeAngle = -90;
    data.forEach((item, i) => {
        const angle = (item.spend / total) * 360;
        const startAngle = cumulativeAngle;
        const endAngle = cumulativeAngle + angle;
        
        const startRad = (startAngle * Math.PI) / 180;
        const endRad = (endAngle * Math.PI) / 180;
        
        const x1 = radius * Math.cos(startRad);
        const y1 = radius * Math.sin(startRad);
        const x2 = radius * Math.cos(endRad);
        const y2 = radius * Math.sin(endRad);
        
        const largeArcFlag = angle > 180 ? 1 : 0;
        const color = colors[i % colors.length];
        
        const pct = ((item.spend / total) * 100).toFixed(1);
        const shortName = item.name.length > 18 ? item.name.substring(0, 18) + '…' : item.name;
        
        svg += `
            <path d="M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}"
                  stroke="${color}"
                  stroke-width="${strokeWidth}"
                  fill="none"
                  stroke-linecap="round"
                  filter="url(#segmentGlow)"
                  stroke-dasharray="${angle / 360 * 2 * Math.PI * radius} ${2 * Math.PI * radius}"
                  stroke-dashoffset="${2 * Math.PI * radius}"
                  style="transition: opacity 0.3s;"
                  onmouseover="showDoughnutTooltip(this, '${shortName}', '${formatCurrency(item.spend)}', '${pct}%', '${color}')"
                  onmouseout="hideDoughnutTooltip()">
                <animate attributeName="stroke-dashoffset" from="${2 * Math.PI * radius}" to="0" dur="1s" begin="${i * 0.15}s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1"/>
            </path>
        `;
        
        cumulativeAngle = endAngle;
    });
    
    svg += `
            </g>
            
            <!-- Legend -->
            <g class="doughnut-legend" transform="translate(320, 60)">
    `;
    
    data.forEach((item, i) => {
        const y = i * 22;
        const pct = ((item.spend / total) * 100).toFixed(1);
        const color = colors[i % colors.length];
        const shortName = item.name.length > 16 ? item.name.substring(0, 16) + '…' : item.name;
        
        svg += `
            <g style="cursor: pointer;">
                <rect x="0" y="${y}" width="12" height="12" rx="2" fill="${color}" filter="url(#segmentGlow)"/>
                <text x="18" y="${y + 9}" font-size="11" fill="${C_WHITE}" font-weight="500">${shortName}</text>
                <text x="18" y="${y + 9}" text-anchor="end" font-size="11" fill="${C_TEXT_SECONDARY}">
                    ${formatCurrency(item.spend)} (${pct}%)
                </text>
            </g>
        `;
    });
    
    svg += `
            </g>
        </svg>
    `;
    
    container.innerHTML = svg;
}

// Tooltip functions
function showBarTooltip(el, metric, value, color) {
    const rect = el.querySelector('rect');
    if (rect) rect.style.opacity = '0.8';
    
    let tooltip = document.getElementById('chart-tooltip');
    if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.id = 'chart-tooltip';
        tooltip.style.cssText = `
            position: fixed;
            background: linear-gradient(135deg, #1A1426, #151020);
            border: 1px solid var(--border-color);
            border-radius: var(--radius-md);
            padding: var(--spacing-sm) var(--spacing-md);
            font-size: 0.85rem;
            z-index: 1000;
            pointer-events: none;
            box-shadow: var(--shadow-card);
            font-family: var(--font-primary);
        `;
        document.body.appendChild(tooltip);
    }
    
    const rectBox = rect.getBoundingClientRect();
    tooltip.innerHTML = `<strong style="color: ${color}">${metric}</strong><br>${value}`;
    tooltip.style.left = (rectBox.left + rectBox.width / 2) + 'px';
    tooltip.style.top = (rectBox.top - 10) + 'px';
    tooltip.style.transform = 'translateX(-50%) translateY(-100%)';
    tooltip.style.opacity = '1';
}

function hideBarTooltip() {
    const tooltip = document.getElementById('chart-tooltip');
    if (tooltip) tooltip.style.opacity = '0';
}

function showDoughnutTooltip(el, name, value, pct, color) {
    el.style.opacity = '0.8';
    
    let tooltip = document.getElementById('chart-tooltip');
    if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.id = 'chart-tooltip';
        tooltip.style.cssText = `
            position: fixed;
            background: linear-gradient(135deg, #1A1426, #151020);
            border: 1px solid var(--border-color);
            border-radius: var(--radius-md);
            padding: var(--spacing-sm) var(--spacing-md);
            font-size: 0.85rem;
            z-index: 1000;
            pointer-events: none;
            box-shadow: var(--shadow-card);
            font-family: var(--font-primary);
        `;
        document.body.appendChild(tooltip);
    }
    
    const rectBox = el.getBoundingClientRect();
    tooltip.innerHTML = `<strong>${name}</strong><br>${value} (${pct})`;
    tooltip.style.left = (rectBox.left + rectBox.width / 2) + 'px';
    tooltip.style.top = (rectBox.top - 10) + 'px';
    tooltip.style.transform = 'translateX(-50%) translateY(-100%)';
    tooltip.style.opacity = '1';
}

function hideDoughnutTooltip() {
    const tooltip = document.getElementById('chart-tooltip');
    if (tooltip) tooltip.style.opacity = '0';
}

// Metric toggle
let activeMetrics = new Set(['spend', 'impressions', 'clicks', 'conversions']);
function toggleMetric(key) {
    if (activeMetrics.has(key)) {
        if (activeMetrics.size === 1) return; // Keep at least one
        activeMetrics.delete(key);
    } else {
        activeMetrics.add(key);
    }
    updateCharts();
}

function updateCampaignsTable() {
    const tbody = document.getElementById('campaigns-table-body');
    const totalEl = document.getElementById('total-campaigns');
    const activeEl = document.getElementById('active-campaigns');
    
    if (totalEl) totalEl.textContent = state.campaigns.length;
    if (activeEl) totalEl.textContent = state.campaigns.filter(c => c.status === 'ACTIVE').length;
    
    if (!tbody) return;
    
    if (state.campaigns.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: var(--spacing-xl); color: var(--text-secondary);">Nenhuma campanha encontrada</td></tr>';
        return;
    }
    
    tbody.innerHTML = state.campaigns.slice(0, 10).map(campaign => {
        const m = getMetrics(campaign.id);
        const ctr = m.impressions > 0 ? (m.clicks / m.impressions * 100).toFixed(2) : 0;
        const cpc = m.clicks > 0 ? (m.spend / m.clicks).toFixed(2) : 0;
        const statusClass = campaign.status === 'ACTIVE' ? 'status-active' : 'status-paused';
        
        return `
            <tr>
                <td><strong>${campaign.name}</strong></td>
                <td>${formatNumber(m.impressions)}</td>
                <td>${formatNumber(m.clicks)}</td>
                <td>${ctr}%</td>
                <td>${formatCurrency(cpc)}</td>
                <td>${formatCurrency(m.spend)}</td>
                <td>${formatCurrency(campaign.budget || 0)}</td>
                <td><span class="status-badge ${statusClass}">${campaign.status.toLowerCase()}</span></td>
            </tr>
        `;
    }).join('');
}

async function loadAllCampaigns() {
    // Ensure account is selected
    if (!state.selectedAccountId && state.accounts.length > 0) {
        await selectAccount(state.accounts[0].id);
    }
    
    await loadCampaigns();
    await loadCampaignMetrics();
    
    const tbody = document.getElementById('all-campaigns-table-body');
    if (!tbody) return;
    
    if (state.campaigns.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: var(--spacing-xl); color: var(--text-secondary);">Nenhuma campanha encontrada para a conta selecionada</td></tr>';
        return;
    }
    
    tbody.innerHTML = state.campaigns.map(campaign => {
        const m = getMetrics(campaign.id);
        const ctr = m.impressions > 0 ? (m.clicks / m.impressions * 100).toFixed(2) : 0;
        const cpc = m.clicks > 0 ? (m.spend / m.clicks).toFixed(2) : 0;
        const statusClass = campaign.status === 'ACTIVE' ? 'status-active' : 'status-paused';
        
        return `
            <tr>
                <td><strong>${campaign.name}</strong></td>
                <td>${campaign.account_id || state.selectedAccountName || 'N/A'}</td>
                <td>${campaign.objective || 'CONVERSIONS'}</td>
                <td>${formatNumber(m.impressions)}</td>
                <td>${formatNumber(m.clicks)}</td>
                <td>${ctr}%</td>
                <td>${formatCurrency(cpc)}</td>
                <td>${formatCurrency(m.spend)}</td>
                <td>${formatCurrency(campaign.daily_budget || campaign.lifetime_budget || 0)}</td>
                <td><span class="status-badge ${statusClass}">${campaign.status.toLowerCase()}</span></td>
            </tr>
        `;
    }).join('');
}

async function loadAnalyticsData() {
    // Ensure accounts are loaded first
    if (state.accounts.length === 0) {
        await loadAccounts();
    }
    
    // Ensure account is selected
    if (!state.selectedAccountId && state.accounts.length > 0) {
        await selectAccount(state.accounts[0].id);
    }
    
    await loadCampaigns();
    await loadCampaignMetrics();
    
    const totalSpend = state.campaigns.reduce((sum, c) => sum + (getMetrics(c.id).spend || 0), 0);
    const totalConversions = state.campaigns.reduce((sum, c) => sum + (getMetrics(c.id).conversions || 0), 0);
    const totalClicks = state.campaigns.reduce((sum, c) => sum + (getMetrics(c.id).clicks || 0), 0);
    const totalImpressions = state.campaigns.reduce((sum, c) => sum + (getMetrics(c.id).impressions || 0), 0);
    
    const cpa = totalConversions > 0 ? (totalSpend / totalConversions).toFixed(2) : 0;
    const roas = totalSpend > 0 ? ((totalConversions * 50) / totalSpend).toFixed(2) : 0; // assuming $50 per conversion
    const frequency = totalImpressions > 0 && totalClicks > 0 ? (totalImpressions / totalClicks).toFixed(2) : 0;
    const efficiency = totalClicks > 0 ? ((totalConversions / totalClicks) * 100).toFixed(1) : 0;
    
    setText('analytics-cpa', formatCurrency(cpa));
    setText('analytics-roas', `${roas}x`);
    setText('analytics-frequency', frequency);
    setText('analytics-efficiency', `${efficiency}%`);
    
    updateAnalyticsCharts();
    await updateTopAdsTable();
}

function updateAnalyticsCharts() {
    const trendChart = document.getElementById('trend-chart');
    const efficiencyChart = document.getElementById('efficiency-chart');
    
    if (!trendChart || !efficiencyChart) return;
    
    const campaigns = state.campaigns.slice(0, 6);
    
    // Trend chart
    const maxSpend = Math.max(...campaigns.map(c => getMetrics(c.id).spend || 0), 1);
    const maxConv = Math.max(...campaigns.map(c => getMetrics(c.id).conversions || 0), 1);
    
    trendChart.innerHTML = campaigns.map((campaign, i) => {
        const m = getMetrics(campaign.id);
        const spendH = (m.spend / maxSpend) * 200;
        const convH = maxConv > 0 ? (m.conversions / maxConv) * 200 : 0;
        
        return `
            <div class="bar-item" style="width: 80px;">
                <div class="bar" style="height: ${spendH}px; background: linear-gradient(180deg, #7900FF, #4B16B8);" title="Investimento: ${formatCurrency(m.spend)}"></div>
                <div class="bar" style="height: ${convH}px; background: linear-gradient(180deg, #A3FF12, #7900FF);" title="Conversões: ${formatNumber(m.conversions)}"></div>
                <div class="bar-label" style="max-width: 100px; font-size: 0.7rem;">${campaign.name.substring(0, 12)}</div>
            </div>
        `;
    }).join('');
    
    // Efficiency chart
    efficiencyChart.innerHTML = campaigns.map(campaign => {
        const m = getMetrics(campaign.id);
        const efficiency = m.clicks > 0 ? ((m.conversions / m.clicks) * 100) : 0;
        const pct = Math.min(efficiency * 10, 100); // scale for visualization
        
        return `
            <div class="bar-item" style="width: 100%; display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
                <div style="width: 100px; font-size: 0.75rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${campaign.name}</div>
                <div style="flex: 1; height: 8px; background: var(--border-color); border-radius: 4px; overflow: hidden;">
                    <div style="width: ${pct}%; height: 100%; background: linear-gradient(90deg, var(--purple-primary), var(--neon-green)); border-radius: 4px;"></div>
                </div>
                <div style="width: 50px; text-align: right; font-weight: 600; font-size: 0.8rem;">${efficiency.toFixed(1)}%</div>
            </div>
        `;
    }).join('');
}

async function updateTopAdsTable() {
    const tbody = document.getElementById('top-ads-table-body');
    if (!tbody) return;
    
    // Get date preset from period selector
    const periodSelectorAnalytics = document.getElementById('period-selector-analytics');
    const datePreset = periodSelectorAnalytics ? periodSelectorAnalytics.value : 'maximum';
    const datePresetMap = {
        '7d': 'last_7d',
        '30d': 'last_30d',
        '90d': 'last_90d',
        'maximum': 'maximum',
        'custom': 'last_30d'
    };
    const metaDatePreset = datePresetMap[datePreset] || 'last_30d';
    
    try {
        // Fetch ads for each campaign and combine
        let allAds = [];
        
        for (const campaign of state.campaigns) {
            try {
                const response = await authFetch(`${config.apiUrl}/api/ads?campaign_id=${campaign.id}&date_preset=${metaDatePreset}`);
                const data = await response.json();
                if (data.success && data.ads) {
                    // Add campaign name to each ad
                    data.ads.forEach(ad => ad.campaignName = campaign.name);
                    allAds.push(...data.ads);
                }
            } catch (e) {
                console.error(`Erro ao buscar anúncios da campanha ${campaign.id}:`, e);
            }
        }
        
        // Sort by impressions (or spend) and take top 10
        allAds.sort((a, b) => (b.impressions || 0) - (a.impressions || 0));
        const topAds = allAds.slice(0, 10);
        
        if (topAds.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: var(--spacing-xl); color: var(--text-secondary);">Nenhum anúncio encontrado</td></tr>';
            return;
        }
        
        tbody.innerHTML = topAds.map(ad => `
            <tr>
                <td>${ad.name}</td>
                <td>${ad.campaignName || 'N/A'}</td>
                <td>${formatNumber(ad.impressions)}</td>
                <td>${formatNumber(ad.clicks)}</td>
                <td>${ad.impressions > 0 ? (ad.clicks / ad.impressions * 100).toFixed(2) : 0}%</td>
                <td>${ad.clicks > 0 ? formatCurrency(ad.spend / ad.clicks) : 'R$ 0,00'}</td>
                <td>${formatNumber(ad.conversions || 0)}</td>
                <td>${ad.conversions > 0 ? formatCurrency(ad.spend / ad.conversions) : 'R$ 0,00'}</td>
            </tr>
        `).join('');
    } catch (e) {
        console.error('Erro ao carregar anúncios:', e);
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: var(--spacing-xl); color: var(--text-secondary);">Erro ao carregar anúncios</td></tr>';
    }
}

async function loadReportsList() {
    const tbody = document.getElementById('reports-table-body');
    if (!tbody) return;
    
    try {
        const res = await authFetch(config.apiUrl + '/api/ai/executions');
        const data = await res.json();
        
        if (!data.success || !data.executions || data.executions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: var(--spacing-xl); color: var(--text-secondary);">Nenhum relatório gerado ainda</td></tr>';
            return;
        }
        
        tbody.innerHTML = data.executions.map(exec => {
            const date = new Date(exec.created_at).toLocaleDateString('pt-BR');
            const periodLabel = {
                'today': 'Hoje',
                'yesterday': 'Ontem',
                'last_7d': 'Últimos 7 dias',
                'last_30d': 'Últimos 30 dias',
                'this_month': 'Este mês',
                'last_month': 'Mês passado',
                'maximum': 'Máximo (todo histórico)'
            }[exec.period] || exec.period;
            
            const accountName = escapeHtml(exec.account_name || exec.account_id);
            const status = exec.status || 'completed';
            const statusClass = status === 'completed' ? 'status-active' : (status === 'running' ? 'status-processing' : 'status-paused');
            
            return `
                <tr>
                    <td>ADVision AI — ${accountName} (${periodLabel})</td>
                    <td>${periodLabel}</td>
                    <td>${accountName}</td>
                    <td>HTML/PDF</td>
                    <td>${date}</td>
                    <td>
                        <button class="btn-submit" onclick="downloadAIReport(${exec.id})" style="padding: 4px 12px; font-size: 0.8rem;">
                            Baixar
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (e) {
        console.error('Error loading reports:', e);
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: var(--spacing-xl); color: #FF6B6B;">Erro ao carregar relatórios</td></tr>';
    }
}

async function loadSettings() {
    const savedCredentials = document.getElementById('saved-credentials-list');
    if (savedCredentials) {
        savedCredentials.innerHTML = state.credentials.map(cred => {
            const isValid = cred.isValid !== false;
            return `
                <div class="credentials-card">
                    <div class="credentials-info">
                        <h3>${escapeHtml(cred.name)} ${isValid ? '<span class="status-badge status-active" style="font-size: 0.7rem; margin-left: 8px;">Ativa</span>' : '<span class="status-badge status-paused" style="font-size: 0.7rem; margin-left: 8px;">Inativa</span>'}</h3>
                        <p>App ID: ${escapeHtml(cred.appId)} • ${escapeHtml(cred.accountId || 'Todas as contas')}</p>
                    </div>
                    <div style="display: flex; gap: 8px;">
                        ${!isValid ? `<button class="btn-submit" onclick="activateCredential('${cred.id}')" style="padding: 4px 12px; font-size: 0.8rem;">Ativar</button>` : ''}
                        <button class="btn-delete" onclick="deleteCredential('${cred.id}')">Remover</button>
                    </div>
                </div>
            `;
        }).join('');
    }
    
    // Load saved settings (sem secrets: token vive no servidor, criptografado)
    try {
        localStorage.removeItem('advision_access_token'); // migração: remove exposição legada
        const appId = localStorage.getItem('advision_app_id');
        const accountId = localStorage.getItem('advision_account_id');
        const credName = localStorage.getItem('advision_cred_name');
        
        if (appId) document.getElementById('settings-app-id').value = appId;
        if (accountId) document.getElementById('settings-account-id').value = accountId;
        if (credName) document.getElementById('settings-cred-name').value = credName;
        const tokenHint = document.getElementById('settings-access-token');
        if (tokenHint) tokenHint.placeholder = 'Token gerenciado pelo servidor (criptografado). Cole aqui apenas para substituir.';
    } catch (e) {
        console.log('No saved settings');
    }

    // Load NVIDIA settings
    try {
        const nvidiaModel = localStorage.getItem('advision_nvidia_model');
        const nvidiaName = localStorage.getItem('advision_nvidia_name');
        
        if (nvidiaModel) document.getElementById('settings-nvidia-model').value = nvidiaModel;
        if (nvidiaName) document.getElementById('settings-nvidia-name').value = nvidiaName;
    } catch (e) {
        console.log('No saved NVIDIA settings');
    }

    // Validate NVIDIA connection on settings load
    await validateNvidiaConnection();
}



// =======================================================
// ADVision AI — Análise Multi-Agente
// =======================================================

async function generateAIAnalysis() {
    const btn = document.getElementById('generate-ai-analysis-btn');
    const periodSelect = document.getElementById('period-selector-analytics');
    const accountSelect = document.getElementById('account-selector-analytics');
    
    if (!btn) return;
    
    const period = periodSelect ? periodSelect.value : 'maximum';
    const accountId = accountSelect ? accountSelect.value : null;
    
    if (!accountId) {
        showNotification('Selecione uma conta de anúncios', 'error');
        return;
    }
    
    // Show loading state
    btn.disabled = true;
    btn.innerHTML = '<span>⏳</span><span>Gerando análise...</span>';
    
    try {
        const response = await authFetch(config.apiUrl + '/api/ai/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                period: period,
                account_id: accountId
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Análise gerada com sucesso!', 'success');
            // Show results in a modal or navigate to reports
            await showAIAnalysisResults(data.execution_id, data.report);
        } else {
            showNotification(data.error || 'Erro ao gerar análise', 'error');
            if (data.details) console.error('Detalhes:', data.details);
        }
    } catch (error) {
        console.error('Erro ao gerar análise:', error);
        showNotification('Erro de conexão com o servidor', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<span>⚡</span><span>Gerar Análise com IA</span>';
    }
}

async function showAIAnalysisResults(executionId, report) {
    // Create modal to show AI analysis results
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal" style="max-width: 900px; max-height: 90vh; overflow-y: auto;">
            <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; padding: var(--spacing-lg); border-bottom: 1px solid var(--border-color);">
                <h2 class="modal-title">ADVision AI — Relatório de Inteligência</h2>
                <button class="close-modal" onclick="this.closest('.modal-overlay').remove()">&times;</button>
            </div>
            <div class="modal-body" style="padding: var(--spacing-xl);">
                <div style="margin-bottom: var(--spacing-xl);">
                    <h3 style="color: var(--neon-green); margin-bottom: var(--spacing-sm);">${escapeHtml(report.title) || 'Análise de Performance'}</h3>
                    <p style="color: var(--text-secondary);">Período: ${escapeHtml(report.period)} | Conta: ${escapeHtml(report.account_name)}</p>
                </div>
                
                <div style="background: var(--card-bg); border: 1px solid var(--border-color); border-radius: var(--radius-lg); padding: var(--spacing-lg); margin-bottom: var(--spacing-lg);">
                    <h4 style="color: var(--neon-green); margin-bottom: var(--spacing-md);">Resumo Executivo</h4>
                    <div style="color: var(--white); line-height: 1.6;">${sanitizeRichHtml(report.executive_summary) || 'Análise em processamento...'}</div>
                </div>
                
                <div id="ai-report-sections">
                    ${renderReportSections(report.sections)}
                </div>
                
                <div style="display: flex; gap: var(--spacing-md); margin-top: var(--spacing-xl); padding-top: var(--spacing-lg); border-top: 1px solid var(--border-color);">
                    <button class="btn-submit" onclick="downloadAIReport('${executionId}')">
                        <span>📥</span> Baixar Relatório Completo
                    </button>
                    <button class="btn-submit" style="background: transparent; border: 1px solid var(--purple-primary);" onclick="navigateToReports()">
                        Ver em Relatórios
                    </button>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Add close on overlay click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

function renderReportSections(sections) {
    if (!sections || !Array.isArray(sections)) return '<p style="color: var(--text-secondary);">Nenhuma seção disponível</p>';
    
    return sections.map(section => `
        <div style="margin-bottom: var(--spacing-lg);">
            <h4 style="color: var(--purple-primary); margin-bottom: var(--spacing-sm); display: flex; align-items: center; gap: var(--spacing-sm);">
                <span>${section.icon || '📊'}</span>
                ${section.title}
            </h4>
            <div style="background: var(--card-bg); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: var(--spacing-md); color: var(--white); line-height: 1.6; white-space: pre-wrap;">
                ${section.content}
            </div>
            ${section.metrics ? renderMetrics(section.metrics) : ''}
        </div>
    `).join('');
}

function renderMetrics(metrics) {
    if (!metrics || typeof metrics !== 'object') return '';
    return `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--spacing-md); margin-top: var(--spacing-md);">
            ${Object.entries(metrics).map(([key, value]) => `
                <div style="background: var(--purple-weak); border: 1px solid var(--purple-primary); border-radius: var(--radius-md); padding: var(--spacing-sm); text-align: center;">
                    <div style="font-size: 1.5rem; font-weight: 700; color: var(--neon-green);">${value}</div>
                    <div style="font-size: 0.75rem; color: var(--text-secondary); text-transform: uppercase;">${key}</div>
                </div>
            `).join('')}
        </div>
    `;
}

async function downloadAIReport(executionId) {
    try {
        const response = await authFetch(config.apiUrl + '/api/ai/report/' + executionId + '/download');
        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'advision-ai-report-' + executionId + '.html';
            a.click();
            window.URL.revokeObjectURL(url);
            showNotification('Relatório baixado!', 'success');
        } else {
            showNotification('Erro ao baixar relatório', 'error');
        }
    } catch (error) {
        console.error('Erro ao baixar:', error);
        showNotification('Erro ao baixar relatório', 'error');
    }
}

function navigateToReports() {
    // Close modal and navigate to reports page
    const modal = document.querySelector('.modal-overlay');
    if (modal) modal.remove();
    navigateToPage('reports');
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        bottom: 24px;
        right: 24px;
        padding: 16px 24px;
        border-radius: 12px;
        font-weight: 600;
        z-index: 2000;
        animation: slideIn 0.3s ease;
        background: ${type === 'success' ? 'rgba(163, 255, 18, 0.1)' : type === 'error' ? 'rgba(255, 107, 107, 0.1)' : 'rgba(121, 0, 255, 0.1)'};
        border: 1px solid ${type === 'success' ? '#A3FF12' : type === 'error' ? '#FF6B6B' : '#7900FF'};
        color: ${type === 'success' ? '#A3FF12' : type === 'error' ? '#FF6B6B' : '#F5F5FA'};
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toLocaleString('pt-BR');
}

function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value);
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

// Add slide animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// =======================================================
// ADVision AI — Dashboard Analysis Functions
// =======================================================

function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Sanitiza HTML dinâmico (saída da IA, conteúdo rico) permitindo formatação básica
function sanitizeRichHtml(html) {
    if (!html) return '';
    if (typeof DOMPurify === 'undefined') return escapeHtml(html); // fallback seguro
    return DOMPurify.sanitize(String(html), { USE_PROFILES: { html: true } });
}

// =======================================================
// Autenticação (JWT em sessionStorage — NUNCA localStorage)
// =======================================================

const AUTH_TOKEN_KEY = 'advision_jwt';

function getAuthToken() {
    return sessionStorage.getItem(AUTH_TOKEN_KEY);
}

async function authFetch(url, options = {}) {
    const token = getAuthToken();
    const headers = { ...(options.headers || {}) };
    if (token && !headers['Authorization']) {
        headers['Authorization'] = 'Bearer ' + token;
    }
    const response = await fetch(url, { ...options, headers });
    if (response.status === 401 && !String(url).includes('/api/auth/')) {
        logoutToLoginScreen('Sessão expirada. Faça login novamente.');
    }
    return response;
}

function logoutToLoginScreen(message) {
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    showLoginOverlay(message || null);
}

async function ensureAuthenticated() {
    const token = getAuthToken();
    if (token) {
        try {
            const res = await authFetch(config.apiUrl + '/api/auth/me', {
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (res.ok) return true;
        } catch (e) { /* servidor inacessível: tenta login igualmente */ }
    }
    showLoginOverlay(null);
    return false;
}

function showLoginOverlay(message, mode = 'login') {
    const overlay = document.getElementById('login-overlay');
    const errorEl = document.getElementById('login-error');
    const submitBtn = document.getElementById('login-submit');
    const hintEl = document.getElementById('login-mode-hint');
    if (!overlay) return;
    if (message) {
        errorEl.textContent = message;
        errorEl.classList.remove('hidden');
    } else {
        errorEl.classList.add('hidden');
    }
    if (mode === 'register') {
        submitBtn.textContent = 'Criar acesso de administrador';
        hintEl.textContent = 'Nenhum usuário existe ainda. O primeiro cadastro torna-se administrador.';
        document.getElementById('login-password').setAttribute('autocomplete', 'new-password');
    } else {
        submitBtn.textContent = 'Entrar';
        hintEl.textContent = 'Use suas credenciais para acessar.';
        document.getElementById('login-password').setAttribute('autocomplete', 'current-password');
    }
    overlay.classList.remove('hidden');
}

function hideLoginOverlay() {
    const overlay = document.getElementById('login-overlay');
    if (overlay) overlay.classList.add('hidden');
}

function setupLogin() {
    const form = document.getElementById('login-form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errorEl = document.getElementById('login-error');
        const submitBtn = document.getElementById('login-submit');
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;
        errorEl.classList.add('hidden');
        submitBtn.disabled = true;

        try {
            let res = await authFetch(config.apiUrl + '/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            let data = await res.json().catch(() => ({}));

            // Bootstrap: nenhum usuário registrado -> oferece cadastro inicial
            if (res.status === 404 && data.no_users) {
                res = await authFetch(config.apiUrl + '/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });
                data = await res.json().catch(() => ({}));
            }

            if (res.ok && data.token) {
                sessionStorage.setItem(AUTH_TOKEN_KEY, data.token);
                hideLoginOverlay();
                window.location.reload(); // reinicializa o app já autenticado
                return;
            }

            errorEl.textContent = data.error || 'Falha na autenticação';
            errorEl.classList.remove('hidden');
            if (data.no_users) showLoginOverlay(data.error, 'register');
        } catch (err) {
            errorEl.textContent = 'Erro de conexão com o servidor';
            errorEl.classList.remove('hidden');
        } finally {
            submitBtn.disabled = false;
        }
    });
}

function getAgentResult(report, agentId) {
    // agent_results is an array of { agent_id, output }
    const agent = report.agent_results?.find(a => a.agent_id === agentId);
    return agent?.output;
}

let aiAnalysisState = {
    currentExecutionId: null,
    isLoading: false,
    lastDataHash: null
};

async function loadAIAnalysis() {
    if (aiAnalysisState.isLoading) return;
    
    const accountId = state.selectedAccountId;
    const periodSelect = document.getElementById('period-selector');
    const period = periodSelect ? periodSelect.value : 'maximum';
    
    if (!accountId) {
        showAIAnalysisEmpty('Selecione uma conta de anúncios');
        return;
    }

    // Show the section
    const section = document.getElementById('ai-analysis-section');
    if (section) section.style.display = 'block';
    
    // Check status first
    try {
        const statusRes = await authFetch(config.apiUrl + '/api/ai/analysis/status?account_id=' + accountId + '&period=' + period);
        const statusData = await statusRes.json();
        
        if (statusData.has_analysis) {
            // Load existing analysis
            await loadAIAnalysisData(accountId, period);
        } else if (statusData.status === 'processing') {
            // Show loading for existing processing
            showAIAnalysisLoading();
            pollAnalysisStatus(accountId, period, statusData.execution_id);
        } else {
            // No analysis - show empty state with option to generate
            showAIAnalysisEmpty('Nenhuma análise disponível para esta conta/período');
        }
    } catch (e) {
        console.error('Error checking analysis status:', e);
        showAIAnalysisError('Erro ao verificar status', e.message);
    }
}

async function loadAIAnalysisData(accountId, period) {
    showAIAnalysisLoading();
    
    try {
        const res = await authFetch(config.apiUrl + '/api/ai/analysis?account_id=' + accountId + '&period=' + period);
        const data = await res.json();
        
        if (data.success) {
            renderAIAnalysis(data);
            aiAnalysisState.currentExecutionId = data.execution_id;
            aiAnalysisState.lastDataHash = data.dataHash;
        } else {
            if (data.code === 'NO_NVIDIA') {
                showAIAnalysisError('NVIDIA não configurada', 'Configure a API Key NVIDIA nas Configurações para gerar análises');
            } else {
                showAIAnalysisError('Erro ao carregar análise', data.error || data.details);
            }
        }
    } catch (e) {
        console.error('Error loading analysis:', e);
        showAIAnalysisError('Erro de conexão', 'Não foi possível conectar ao servidor');
    }
}

async function refreshAIAnalysis() {
    if (aiAnalysisState.isLoading) return;
    
    const accountId = state.selectedAccountId;
    const periodSelect = document.getElementById('period-selector');
    const period = periodSelect ? periodSelect.value : 'maximum';
    
    if (!accountId) {
        showNotification('Selecione uma conta de anúncios', 'error');
        return;
    }

    aiAnalysisState.isLoading = true;
    const btn = document.getElementById('ai-refresh-btn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>⏳</span> Atualizando...';
    }
    
    showAIAnalysisLoading();
    
    try {
        const res = await authFetch(config.apiUrl + '/api/ai/analysis/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_id: accountId, period: period })
        });
        const data = await res.json();
        
        if (data.success) {
            renderAIAnalysis(data);
            aiAnalysisState.currentExecutionId = data.execution_id;
            aiAnalysisState.lastDataHash = data.dataHash;
            showNotification(data.cached ? 'Análise já atualizada' : 'Análise atualizada com sucesso', 'success');
        } else {
            showAIAnalysisError('Erro ao atualizar', data.error || data.details);
        }
    } catch (e) {
        console.error('Error refreshing analysis:', e);
        showAIAnalysisError('Erro de conexão', 'Não foi possível conectar ao servidor');
    } finally {
        aiAnalysisState.isLoading = false;
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<span>🔄</span> Atualizar Análise';
        }
    }
}

async function pollAnalysisStatus(accountId, period, executionId) {
    const maxAttempts = 60; // 5 minutes max
    let attempts = 0;
    
    const poll = async () => {
        attempts++;
        if (attempts > maxAttempts) {
            showAIAnalysisError('Tempo esgotado', 'A análise está demorando muito. Tente novamente.');
            return;
        }
        
        try {
            const res = await authFetch(config.apiUrl + '/api/ai/analysis/status?account_id=' + accountId + '&period=' + period);
            const data = await res.json();
            
            if (data.has_analysis) {
                await loadAIAnalysisData(accountId, period);
            } else if (data.status === 'processing') {
                updateLoadingSteps(data.execution_id);
                setTimeout(poll, 5000);
            } else if (data.status === 'failed') {
                showAIAnalysisError('Análise falhou', 'Ocorreu um erro durante o processamento');
            } else {
                setTimeout(poll, 5000);
            }
        } catch (e) {
            console.error('Poll error:', e);
            setTimeout(poll, 5000);
        }
    };
    
    poll();
}

function updateLoadingSteps(executionId) {
    const steps = document.getElementById('ai-loading-steps');
    if (!steps) return;
    
    const stepNames = [
        { id: 'step1', name: 'Coletando dados do Meta Ads', agent: '01' },
        { id: 'step2', name: 'Analisando métricas gerais', agent: '01' },
        { id: 'step3', name: 'Diagnosticando campanhas', agent: '02' },
        { id: 'step4', name: 'Identificando tendências', agent: '03' },
        { id: 'step5', name: 'Gerando recomendações', agent: '04' },
        { id: 'step6', name: 'Validando resultados', agent: '05' },
        { id: 'step7', name: 'Gerando relatório final', agent: '06' }
    ];
    
    steps.innerHTML = stepNames.map((s, i) => 
        '<span class="ai-loading-step" id="' + s.id + '">' + s.name + '</span>'
    ).join('');
}

function showAIAnalysisLoading() {
    hideAllAIStates();
    const loading = document.getElementById('ai-analysis-loading');
    if (loading) loading.style.display = 'flex';
}

function showAIAnalysisError(title, message) {
    hideAllAIStates();
    const error = document.getElementById('ai-analysis-error');
    if (error) {
        document.getElementById('ai-error-title').textContent = title;
        document.getElementById('ai-error-message').textContent = message;
        error.style.display = 'flex';
    }
}

function showAIAnalysisEmpty(message) {
    hideAllAIStates();
    const empty = document.getElementById('ai-analysis-empty');
    if (empty) {
        empty.querySelector('p').textContent = message;
        empty.style.display = 'flex';
    }
}

function hideAllAIStates() {
    const states = ['ai-analysis-loading', 'ai-analysis-error', 'ai-analysis-empty', 'ai-analysis-content'];
    states.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
}

function renderAIAnalysis(data) {
    hideAllAIStates();
    const content = document.getElementById('ai-analysis-content');
    if (!content) return;
    
    const report = data.report?.full_report_json || data.report;
    const metaData = data.metaData;
    
    if (!report) {
        showAIAnalysisError('Dados inválidos', 'A análise não contém dados válidos');
        return;
    }
    
    // Update meta info
    updateAIMetaInfo(metaData, data);
    
    // A. Diagnóstico Geral
    const diagnosisEl = document.getElementById('ai-diagnosis-general');
    if (diagnosisEl && report.executive_summary) {
        diagnosisEl.innerHTML = sanitizeRichHtml(report.executive_summary);
    }
    
    // B. Pontos Positivos
    renderPositivePoints(report);
    
    // C. Pontos Negativos
    renderNegativePoints(report);
    
    // D. Recomendações
    renderRecommendations(report);
    
    // E. Ações Prioritárias
    renderPriorityActions(report);
    
    // F. Análise por Campanha
    renderCampaignAnalysis(report, metaData);
    
    content.style.display = 'block';
}

function updateAIMetaInfo(metaData, data) {
    const accountName = metaData?.account?.name || state.selectedAccountName || 'Conta desconhecida';
    const period = metaData?.period || 'maximum';
    const updated = data.cached ? 'Cache' : 'Agora mesmo';
    
    const accountEl = document.getElementById('ai-meta-account');
    const periodEl = document.getElementById('ai-meta-period');
    const updatedEl = document.getElementById('ai-meta-updated');
    
    if (accountEl) accountEl.textContent = accountName;
    if (periodEl) periodEl.textContent = formatPeriodLabel(period);
    if (updatedEl) updatedEl.textContent = data.completed_at ? formatDateTime(data.completed_at) : updated;
}

function formatPeriodLabel(period) {
    const labels = {
        '7d': 'Últimos 7 dias',
        '30d': 'Últimos 30 dias',
        '90d': 'Últimos 90 dias',
        'maximum': 'Máximo (todo histórico)',
        'custom': 'Personalizado'
    };
    return labels[period] || period;
}

function formatDateTime(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString('pt-BR', { 
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit' 
    });
}

function renderPositivePoints(report) {
    const container = document.getElementById('ai-positive-points');
    if (!container) return;
    
    // Extract from agent 01 (metrics) and agent 02 (campaigns) and agent 06 (report)
    const points = [];
    
    // From report sections
    const metricsSection = report.sections?.find(s => s.id === 'metrics');
    if (metricsSection?.content) {
        points.push({
            title: 'Visão Geral de Métricas',
            desc: metricsSection.content.substring(0, 200) + '...'
        });
    }
    
    // From agent 01 key_insights
    const agent01 = getAgentResult(report, '01_metrics');
    if (agent01?.key_insights) {
        agent01.key_insights.forEach((insight, i) => {
            points.push({ title: 'Insight ' + (i+1), desc: insight });
        });
    }
    
    // From campaigns - estrelas
    const agent02 = getAgentResult(report, '02_campaigns');
    if (agent02?.campaigns) {
        const estrelas = agent02.campaigns.filter(c => c.classification === 'Estrela');
        if (estrelas.length > 0) {
            points.push({
                title: estrelas.length + ' Campanha(s) "Estrela"',
                desc: 'Campanhas com alto ROAS e potencial de escala: ' + estrelas.map(c => c.campaign_name).join(', ')
            });
        }
        const vacas = agent02.campaigns.filter(c => c.classification === 'Vaca Leiteira');
        if (vacas.length > 0) {
            points.push({
                title: vacas.length + ' Campanha(s) "Vaca Leiteira"',
                desc: 'Campanhas estáveis e consistentes: ' + vacas.map(c => c.campaign_name).join(', ')
            });
        }
    }
    
    // From agent 03 trends
    const agent03 = getAgentResult(report, '03_trends');
    if (agent03?.trend_direction === 'improving') {
        points.push({
            title: 'Tendência de Melhoria',
            desc: 'As métricas mostram evolução positiva no período analisado'
        });
    }
    
    container.innerHTML = points.slice(0, 6).map(p => 
        '<li><div class="ai-point-icon">✅</div><div class="ai-point-content"><div class="ai-point-title">' + escapeHtml(p.title) + '</div><div class="ai-point-desc">' + escapeHtml(p.desc) + '</div></div></li>'
    ).join('') || '<li style="color: var(--text-secondary);">Nenhum ponto positivo identificado</li>';
}

function renderNegativePoints(report) {
    const container = document.getElementById('ai-negative-points');
    if (!container) return;
    
    const points = [];
    
    // From agent 01 anomalies
    const agent01 = getAgentResult(report, '01_metrics');
    if (agent01?.anomalies) {
        agent01.anomalies.forEach(a => {
            points.push({
                title: 'Anomalia: ' + a.metric,
                desc: 'Valor ' + a.value + ' fora do esperado (' + a.expected_range + ') — Severidade: ' + a.severity
            });
        });
    }
    
    // From agent 01 benchmarks
    if (agent01?.benchmarks_comparison) {
        const b = agent01.benchmarks_comparison;
        if (b.ctr_vs_benchmark === 'below') points.push({ title: 'CTR abaixo do benchmark', desc: 'A taxa de cliques está abaixo da referência de mercado' });
        if (b.cpc_vs_benchmark === 'above') points.push({ title: 'CPC acima do benchmark', desc: 'O custo por clique está acima da referência de mercado' });
        if (b.cpa_vs_benchmark === 'above') points.push({ title: 'CPA acima do benchmark', desc: 'O custo por aquisição está acima da referência de mercado' });
    }
    
    // From agent 02 - abacaxis
    const agent02 = getAgentResult(report, '02_campaigns');
    if (agent02?.campaigns) {
        const abacaxis = agent02.campaigns.filter(c => c.classification === 'Abacaxi');
        if (abacaxis.length > 0) {
            points.push({
                title: abacaxis.length + ' Campanha(s) "Abacaxi"',
                desc: 'Campanhas com prejuízo: ' + abacaxis.map(c => c.campaign_name + ' (CPA: R$ ' + c.cpa.toFixed(2) + ')').join('; ')
            });
        }
        const questoes = agent02.campaigns.filter(c => c.classification === 'Ponto de Interrogação');
        if (questoes.length > 0) {
            points.push({
                title: questoes.length + ' Campanha(s) "Ponto de Interrogação"',
                desc: 'Campanhas com potencial mas desempenho incerto: ' + questoes.map(c => c.campaign_name).join(', ')
            });
        }
    }
    
    // From agent 03 - creative fatigue
    const agent03 = getAgentResult(report, '03_trends');
    if (agent03?.creative_fatigue?.detected) {
        points.push({
            title: 'Fadiga de Criativo Detectada',
            desc: 'Campanhas afetadas: ' + (agent03.creative_fatigue.affected_campaigns?.join(', ') || 'N/A') + ' — Confiança: ' + Math.round(agent03.creative_fatigue.confidence * 100) + '%'
        });
    }
    
    container.innerHTML = points.slice(0, 6).map(p => 
        '<li><div class="ai-point-icon">⚠️</div><div class="ai-point-content"><div class="ai-point-title">' + escapeHtml(p.title) + '</div><div class="ai-point-desc">' + escapeHtml(p.desc) + '</div></div></li>'
    ).join('') || '<li style="color: var(--text-secondary);">Nenhum ponto negativo identificado</li>';
}

function renderRecommendations(report) {
    const container = document.getElementById('ai-recommendations');
    if (!container) return;
    
    const agent04 = getAgentResult(report, '04_strategist');
    const recs = agent04?.recommendations || [];
    
    container.innerHTML = recs.slice(0, 5).map(r => {
        const priorityClass = r.priority || 'medium';
        const category = r.category || 'general';
        return '<div class="ai-recommendation-item"><div class="ai-rec-icon">💡</div><div class="ai-rec-content"><div class="ai-rec-title">' + escapeHtml(r.title) + '</div><div class="ai-rec-desc">' + escapeHtml(r.description) + '</div><div class="ai-rec-meta"><span class="ai-rec-tag ai-rec-priority ' + priorityClass + '">' + (priorityClass === 'critical' ? 'Crítica' : priorityClass) + '</span><span class="ai-rec-tag">' + category + '</span><span class="ai-rec-tag">' + (r.timeline_days || '?') + ' dias</span></div></div></div>';
    }).join('') || '<div style="color: var(--text-secondary); padding: var(--spacing-md);">Nenhuma recomendação disponível</div>';
}

function renderPriorityActions(report) {
    const agent04 = getAgentResult(report, '04_strategist');
    const recs = agent04?.recommendations || [];
    const quickWins = agent04?.quick_wins || [];
    const strategicMoves = agent04?.strategic_moves || [];
    
    // High: critical + high priority
    const high = recs.filter(r => r.priority === 'critical' || r.priority === 'high');
    // Medium: medium priority
    const medium = recs.filter(r => r.priority === 'medium');
    // Low: low priority
    const low = recs.filter(r => r.priority === 'low');
    
    const highEl = document.getElementById('ai-priority-high');
    const mediumEl = document.getElementById('ai-priority-medium');
    const lowEl = document.getElementById('ai-priority-low');
    
    if (highEl) highEl.innerHTML = high.map(r => '<li>' + escapeHtml(r.title) + ': ' + escapeHtml(r.specific_action?.substring(0, 100) || '') + '</li>').join('') || '<li style="color: var(--text-secondary);">Nenhuma</li>';
    if (mediumEl) mediumEl.innerHTML = medium.map(r => '<li>' + escapeHtml(r.title) + '</li>').join('') || '<li style="color: var(--text-secondary);">Nenhuma</li>';
    if (lowEl) lowEl.innerHTML = low.map(r => '<li>' + escapeHtml(r.title) + '</li>').join('') || '<li style="color: var(--text-secondary);">Nenhuma</li>';
}

function renderCampaignAnalysis(report, metaData) {
    const container = document.getElementById('ai-campaigns-list');
    if (!container) return;
    
    const agent02 = getAgentResult(report, '02_campaigns');
    const campaigns = agent02?.campaigns || [];
    const metaCampaigns = metaData?.campaigns || [];
    
    container.innerHTML = campaigns.map((campaign, index) => {
        const metaCamp = metaCampaigns.find(c => c.id === campaign.campaign_id);
        const metrics = metaCamp?.metrics || {};
        
        const classificationColors = {
            'Estrela': 'var(--neon-green)',
            'Vaca Leiteira': '#4CAF50',
            'Ponto de Interrogação': '#FFC107',
            'Abacaxi': '#FF6B6B'
        };
        const color = classificationColors[campaign.classification] || 'var(--text-secondary)';
        
        return '<div class="ai-campaign-item" id="ai-campaign-' + campaign.campaign_id + '"><div class="ai-campaign-header" onclick="toggleCampaignAnalysis(\'' + campaign.campaign_id + '\')"><span class="ai-campaign-expand">▶</span><div class="ai-campaign-info"><div class="ai-campaign-name">' + escapeHtml(campaign.campaign_name) + '</div><div class="ai-campaign-meta"><span>Objetivo: ' + escapeHtml(campaign.objective || 'N/A') + '</span><span>Status: ' + escapeHtml(campaign.status || 'N/A') + '</span><span style="color: ' + color + '; font-weight: 600;">' + escapeHtml(campaign.classification) + '</span></div></div><div class="ai-campaign-kpis"><div class="ai-campaign-kpi"><span class="kpi-label">Investimento</span><span class="kpi-value">' + formatCurrency(metrics.spend || 0) + '</span></div><div class="ai-campaign-kpi"><span class="kpi-label">CTR</span><span class="kpi-value">' + ((metrics.ctr || 0).toFixed(2)) + '%</span></div><div class="ai-campaign-kpi"><span class="kpi-label">CPA</span><span class="kpi-value">' + formatCurrency(campaign.cpa || 0) + '</span></div><div class="ai-campaign-kpi"><span class="kpi-label">Resultados</span><span class="kpi-value">' + (metrics.conversions || 0) + '</span></div></div></div><div class="ai-campaign-body"><div class="ai-campaign-section"><h5>Diagnóstico</h5><p style="color: var(--white); line-height: 1.6;">' + escapeHtml(campaign.diagnosis || 'Sem diagnóstico detalhado') + '</p></div><div class="ai-campaign-section"><h5>Recomendação: ' + escapeHtml(campaign.recommendation || 'N/A') + ' (Prioridade: ' + (campaign.priority || 'N/A') + ')</h5><ul class="ai-points-list"><li><div class="ai-point-icon">🎯</div><div class="ai-point-content"><div class="ai-point-title">Ação sugerida</div><div class="ai-point-desc">' + escapeHtml(campaign.diagnosis || 'Ver análise completa') + '</div></div></li></ul></div><div class="ai-campaign-section"><h5>Métricas Detalhadas</h5><div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--spacing-sm);"><div><strong>Impressões:</strong> ' + formatNumber(metrics.impressions || 0) + '</div><div><strong>Cliques:</strong> ' + formatNumber(metrics.clicks || 0) + '</div><div><strong>CTR:</strong> ' + ((metrics.ctr || 0).toFixed(2)) + '%</div><div><strong>CPC:</strong> ' + formatCurrency(metrics.cpc || 0) + '</div><div><strong>CPM:</strong> ' + formatCurrency(metrics.cpm || 0) + '</div><div><strong>Alcance:</strong> ' + formatNumber(metrics.reach || 0) + '</div><div><strong>Frequência:</strong> ' + ((metrics.frequency || 0).toFixed(2)) + '</div><div><strong>Conversões:</strong> ' + (metrics.conversions || 0) + '</div></div></div></div></div>';
    }).join('') || '<div style="text-align: center; padding: var(--spacing-xl); color: var(--text-secondary);">Nenhuma campanha para analisar</div>';
}

function toggleCampaignAnalysis(campaignId) {
    const item = document.getElementById('ai-campaign-' + campaignId);
    if (item) {
        item.classList.toggle('expanded');
    }
}

function openChatWithContext() {
    // Navigate to chat page with current account/period context
    navigateToPage('chat');
    // The chat page will auto-load the analysis context
    setTimeout(() => {
        if (window.loadChatPage) window.loadChatPage();
    }, 100);
}

// Auto-load AI analysis when dashboard loads
async function initDashboardAI() {
    // Called after dashboard data loads
    if (state.selectedAccountId) {
        // Small delay to let UI settle
        setTimeout(() => loadAIAnalysis(), 500);
    }
}

// Also trigger when account/period changes
const originalSelectAccount = window.selectAccount || selectAccount;
window.selectAccount = async function(accountId) {
    const result = await originalSelectAccount(accountId);
    if (result && state.currentPage === 'dashboard') {
        setTimeout(() => loadAIAnalysis(), 500);
    }
    return result;
};

// Period selector change handler for dashboard
document.addEventListener('change', function(e) {
    if (e.target.id === 'period-selector' && state.currentPage === 'dashboard') {
        setTimeout(() => loadAIAnalysis(), 300);
    }
});

// Expose globally
window.loadAIAnalysis = loadAIAnalysis;
window.refreshAIAnalysis = refreshAIAnalysis;
window.toggleCampaignAnalysis = toggleCampaignAnalysis;
window.openChatWithContext = openChatWithContext;
window.initDashboardAI = initDashboardAI;
window.downloadAIReport = downloadAIReport;

// Expose deleteCredential globally
window.deleteCredential = deleteCredential;
window.activateCredential = activateCredential;

// =======================================================
// ADVision AI — Chat IA Functions
// =======================================================

let chatState = {
    currentSessionId: null,
    currentAccountId: null,
    currentPeriod: 'maximum',
    isSending: false,
    sessions: [],
    messages: []
};

async function loadChatPage() {
    // Load accounts into selector
    await loadChatAccounts();
    
    // Load sessions list
    await loadChatSessions();
    
    // Setup event listeners
    setupChatListeners();
}

async function loadChatAccounts() {
    const select = document.getElementById('chat-account-selector');
    if (!select) return;
    
    try {
        const res = await authFetch(config.apiUrl + '/api/accounts');
        const data = await res.json();
        
        if (data.success && data.accounts.length > 0) {
            select.innerHTML = data.accounts.map(acc => 
                '<option value="' + acc.id + '">' + escapeHtml(acc.name) + '</option>'
            ).join('');
            
            // If we have a selected account from state, select it
            if (state.selectedAccountId) {
                select.value = state.selectedAccountId;
                chatState.currentAccountId = state.selectedAccountId;
            } else {
                chatState.currentAccountId = data.accounts[0].id;
                select.value = chatState.currentAccountId;
            }
            
            // Load sessions for this account
            await loadChatSessions();
        } else {
            select.innerHTML = '<option value="">Nenhuma conta disponível</option>';
        }
    } catch (e) {
        console.error('Error loading chat accounts:', e);
        select.innerHTML = '<option value="">Erro ao carregar</option>';
    }
}

async function loadChatSessions() {
    const container = document.getElementById('chat-sessions-list');
    if (!container) return;
    
    const accountId = chatState.currentAccountId;
    if (!accountId) {
        container.innerHTML = '<div class="empty-state" style="padding: var(--spacing-lg);"><div class="empty-state-icon">💬</div><p>Selecione uma conta</p></div>';
        return;
    }
    
    try {
        const res = await authFetch(config.apiUrl + '/api/ai/chat/sessions?account_id=' + accountId);
        const data = await res.json();
        
        if (data.success && data.sessions.length > 0) {
            chatState.sessions = data.sessions;
            container.innerHTML = data.sessions.map(session => {
                const time = session.last_message_time 
                    ? new Date(session.last_message_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                    : '';
                return '<div class="chat-session-item' + (chatState.currentSessionId === session.id ? ' active' : '') + '" data-session-id="' + session.id + '">' +
                    '<div class="chat-session-title">' + escapeHtml(session.title) + '</div>' +
                    '<div class="chat-session-preview">' + escapeHtml(session.last_message_preview) + '</div>' +
                    '<div class="chat-session-time">' + time + '</div>' +
                    '<button class="chat-session-delete" onclick="event.stopPropagation(); deleteChatSession(' + session.id + ')" aria-label="Excluir">🗑️</button>' +
                '</div>';
            }).join('');
            
            // Add click listeners
            document.querySelectorAll('.chat-session-item').forEach(item => {
                item.addEventListener('click', () => {
                    const sessionId = parseInt(item.dataset.sessionId);
                    openChatSession(sessionId);
                });
            });
        } else {
            container.innerHTML = '<div class="empty-state" style="padding: var(--spacing-lg);"><div class="empty-state-icon">💬</div><p>Nenhuma conversa iniciada</p><button class="btn-submit" onclick="startNewChat()" style="margin-top: var(--spacing-md); width: 100%;">Iniciar Nova Conversa</button></div>';
        }
    } catch (e) {
        console.error('Error loading chat sessions:', e);
        container.innerHTML = '<div class="empty-state" style="padding: var(--spacing-lg); color: #FF6B6B;">Erro ao carregar conversas</div>';
    }
}

async function startNewChat() {
    const accountId = chatState.currentAccountId;
    const periodSelect = document.getElementById('period-selector');
    const period = periodSelect ? periodSelect.value : 'maximum';
    
    if (!accountId) {
        showNotification('Selecione uma conta de anúncios', 'error');
        return;
    }
    
    try {
        const res = await authFetch(config.apiUrl + '/api/ai/chat/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_id: accountId, period: period })
        });
        const data = await res.json();
        
        if (data.success) {
            chatState.currentSessionId = data.session.id;
            chatState.currentPeriod = period;
            showChatSession(data.session);
            await loadChatSessions();
        } else {
            showNotification('Erro ao criar conversa: ' + (data.error || 'Desconhecido'), 'error');
        }
    } catch (e) {
        console.error('Error creating chat session:', e);
        showNotification('Erro de conexão', 'error');
    }
}

async function openChatSession(sessionId) {
    try {
        const res = await authFetch(config.apiUrl + '/api/ai/chat/sessions/' + sessionId + '/messages');
        const data = await res.json();
        
        if (data.success) {
            chatState.currentSessionId = sessionId;
            chatState.messages = data.messages;
            
            // Find session info
            const session = chatState.sessions.find(s => s.id === sessionId);
            if (session) {
                chatState.currentAccountId = session.account_id;
                chatState.currentPeriod = session.period;
            }
            
            showChatSession({ id: sessionId, title: session?.title });
            renderChatMessages();
        } else {
            showNotification('Erro ao carregar conversa', 'error');
        }
    } catch (e) {
        console.error('Error opening chat session:', e);
        showNotification('Erro de conexão', 'error');
    }
}

function showChatSession(session) {
    const welcome = document.getElementById('chat-welcome');
    const sessionEl = document.getElementById('chat-session');
    const messagesEl = document.getElementById('chat-messages');
    
    if (welcome) welcome.style.display = 'none';
    if (sessionEl) sessionEl.style.display = 'flex';
    if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderChatMessages() {
    const container = document.getElementById('chat-messages');
    if (!container) return;
    
    container.innerHTML = chatState.messages.map(msg => {
        const time = new Date(msg.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const isUser = msg.role === 'user';
        return '<div class="chat-message ' + (isUser ? 'user' : 'assistant') + '">' +
            '<div class="chat-message-bubble">' +
                '<div class="chat-message-content">' + escapeHtml(msg.content).replace(/\n/g, '<br>') + '</div>' +
                '<div class="chat-message-time">' + time + '</div>' +
            '</div>' +
        '</div>';
    }).join('');
    
    // Scroll to bottom
    container.scrollTop = container.scrollHeight;
}

function showTypingIndicator(show) {
    const typing = document.getElementById('chat-typing');
    if (typing) typing.style.display = show ? 'flex' : 'none';
    
    if (show) {
        const messages = document.getElementById('chat-messages');
        if (messages) messages.scrollTop = messages.scrollHeight;
    }
}

async function sendChatMessage() {
    if (chatState.isSending) return;
    
    const input = document.getElementById('chat-input');
    const message = input?.value?.trim();
    
    if (!message || !chatState.currentSessionId) return;
    
    chatState.isSending = true;
    input.value = '';
    input.style.height = 'auto';
    
    // Add user message to UI immediately
    const tempMsg = {
        role: 'user',
        content: message,
        created_at: new Date().toISOString()
    };
    chatState.messages.push(tempMsg);
    renderChatMessages();
    
    showTypingIndicator(true);
    
    try {
        const res = await authFetch(config.apiUrl + '/api/ai/chat/sessions/' + chatState.currentSessionId + '/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: message })
        });
        const data = await res.json();
        
        showTypingIndicator(false);
        
        if (data.success) {
            // Replace temp message with real one (or just add assistant response)
            chatState.messages.push({
                role: 'assistant',
                content: data.response,
                created_at: new Date().toISOString()
            });
            renderChatMessages();
            
            // Refresh sessions list to update preview
            await loadChatSessions();
        } else {
            // Remove temp user message on error
            chatState.messages.pop();
            renderChatMessages();
            showNotification('Erro: ' + (data.error || 'Desconhecido'), 'error');
        }
    } catch (e) {
        showTypingIndicator(false);
        chatState.messages.pop();
        renderChatMessages();
        console.error('Error sending message:', e);
        showNotification('Erro de conexão', 'error');
    } finally {
        chatState.isSending = false;
    }
}

async function deleteChatSession(sessionId) {
    if (!confirm('Excluir esta conversa?')) return;
    
    try {
        const res = await authFetch(config.apiUrl + '/api/ai/chat/sessions/' + sessionId, {
            method: 'DELETE'
        });
        const data = await res.json();
        
        if (data.success) {
            if (chatState.currentSessionId === sessionId) {
                chatState.currentSessionId = null;
                chatState.messages = [];
                showWelcomeScreen();
            }
            await loadChatSessions();
            showNotification('Conversa excluída', 'success');
        } else {
            showNotification('Erro ao excluir', 'error');
        }
    } catch (e) {
        console.error('Error deleting session:', e);
        showNotification('Erro de conexão', 'error');
    }
}

function showWelcomeScreen() {
    const welcome = document.getElementById('chat-welcome');
    const sessionEl = document.getElementById('chat-session');
    
    if (welcome) welcome.style.display = 'flex';
    if (sessionEl) sessionEl.style.display = 'none';
}

function setupChatListeners() {
    // Account selector change
    const accountSelect = document.getElementById('chat-account-selector');
    if (accountSelect) {
        accountSelect.addEventListener('change', async (e) => {
            chatState.currentAccountId = e.target.value;
            chatState.currentSessionId = null;
            chatState.messages = [];
            await loadChatSessions();
            showWelcomeScreen();
        });
    }
    
    // New session button
    const newSessionBtn = document.getElementById('chat-new-session-btn');
    if (newSessionBtn) {
        newSessionBtn.addEventListener('click', startNewChat);
    }
    
    // Send message
    const input = document.getElementById('chat-input');
    const sendBtn = document.getElementById('chat-send-btn');
    
    if (input) {
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendChatMessage();
            }
        });
        
        // Auto-resize textarea
        input.addEventListener('input', () => {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 120) + 'px';
        });
    }
    
    if (sendBtn) {
        sendBtn.addEventListener('click', sendChatMessage);
    }
    
    // Suggestion chips
    document.querySelectorAll('.suggestion-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const prompt = chip.dataset.prompt;
            if (prompt && !chatState.currentSessionId) {
                startNewChat().then(() => {
                    if (chatState.currentSessionId) {
                        const input = document.getElementById('chat-input');
                        if (input) {
                            input.value = prompt;
                            sendChatMessage();
                        }
                    }
                });
            } else if (prompt && chatState.currentSessionId) {
                const input = document.getElementById('chat-input');
                if (input) {
                    input.value = prompt;
                    sendChatMessage();
                }
            }
        });
    });
}

// Expose globally
window.loadChatPage = loadChatPage;
window.startNewChat = startNewChat;
window.sendChatMessage = sendChatMessage;
window.openChatSession = openChatSession;
window.deleteChatSession = deleteChatSession;