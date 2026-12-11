/* =======================================================
   ADVISION PREMIUM - Signals Store
   Centralized reactive state management using preact/signals
   ======================================================= */

import { signal, computed } from '@preact/signals';

// =======================================================
// Auth Store
// =======================================================
export const authStore = {
  user: signal(null),
  token: signal(null),
  isAuthenticated: signal(false),
  isLoading: signal(false),
  error: signal(null),

  // Computed
  get isLoggedIn() {
    return this.isAuthenticated.value && !!this.token.value;
  },

  get authHeader() {
    return this.token.value ? `Bearer ${this.token.value}` : null;
  },

  get role() {
    return this.user.value?.role || null;
  },

  get isGestor() {
    return this.role === 'gestor' || this.role === 'admin';
  },

  get isEmpresario() {
    return this.role === 'empresario';
  },

  get isAdmin() {
    return this.role === 'admin';
  },

  // Actions
  setAuth(user, token) {
    this.user.value = user;
    this.token.value = token;
    this.isAuthenticated.value = true;
    this.error.value = null;
    // Persist to sessionStorage
    sessionStorage.setItem('advision_token', token);
    sessionStorage.setItem('advision_user', JSON.stringify(user));
  },

  clearAuth() {
    this.user.value = null;
    this.token.value = null;
    this.isAuthenticated.value = false;
    this.error.value = null;
    sessionStorage.removeItem('advision_token');
    sessionStorage.removeItem('advision_user');
  },

  setLoading(loading) {
    this.isLoading.value = loading;
  },

  setError(error) {
    this.error.value = error;
  },

  // Initialize from sessionStorage
  init() {
    const token = sessionStorage.getItem('advision_token');
    const user = sessionStorage.getItem('advision_user');
    if (token && user) {
      try {
        this.setAuth(JSON.parse(user), token);
      } catch {
        this.clearAuth();
      }
    }
  }
};

// =======================================================
// Campaigns Store
// =======================================================
export const campaignsStore = {
  campaigns: signal([]),
  accounts: signal([]),
  ads: signal([]),
  selectedAccountId: signal(null),
  selectedAccountName: signal(null),
  selectedPeriod: signal('last_30_days'),
  isLoading: signal(false),
  error: signal(null),

  // Computed
  get filteredCampaigns() {
    if (!this.selectedAccountId.value) return this.campaigns.value;
    return this.campaigns.value.filter(c => c.account_id === this.selectedAccountId.value);
  },

  get activeCampaigns() {
    return this.campaigns.value.filter(c => c.status === 'ACTIVE');
  },

  get totalSpend() {
    return this.campaigns.value.reduce((sum, c) => sum + (Number(c.spend) || 0), 0);
  },

  get totalImpressions() {
    return this.campaigns.value.reduce((sum, c) => sum + (Number(c.impressions) || 0), 0);
  },

  get totalClicks() {
    return this.campaigns.value.reduce((sum, c) => sum + (Number(c.clicks) || 0), 0);
  },

  get totalConversions() {
    return this.campaigns.value.reduce((sum, c) => sum + (Number(c.conversions) || 0), 0);
  },

  // Actions
  setCampaigns(campaigns) {
    this.campaigns.value = campaigns;
  },

  setAccounts(accounts) {
    this.accounts.value = accounts;
    // Auto-select first account if none selected
    if (!this.selectedAccountId.value && accounts.length > 0) {
      this.selectAccount(accounts[0].id, accounts[0].name);
    }
  },

  setAds(ads) {
    this.ads.value = ads;
  },

  selectAccount(accountId, accountName) {
    this.selectedAccountId.value = accountId;
    this.selectedAccountName.value = accountName;
    localStorage.setItem('advision_selected_account', accountId);
    localStorage.setItem('advision_selected_account_name', accountName || '');
  },

  setPeriod(period) {
    this.selectedPeriod.value = period;
  },

  setLoading(loading) {
    this.isLoading.value = loading;
  },

  setError(error) {
    this.error.value = error;
  },

  clearError() {
    this.error.value = null;
  }
};

// =======================================================
// Metrics Store
// =======================================================
export const metricsStore = {
  metrics: signal({}), // keyed by campaign_id
  aggregated: signal(null),
  isLoading: signal(false),
  error: signal(null),

  // Computed
  get kpis() {
    const agg = this.aggregated.value;
    if (!agg) return { spend: 0, impressions: 0, clicks: 0, conversions: 0, ctr: 0, cpc: 0, cpm: 0, roas: 0 };
    return {
      spend: agg.total_spend || 0,
      impressions: agg.total_impressions || 0,
      clicks: agg.total_clicks || 0,
      conversions: agg.total_conversions || 0,
      ctr: agg.total_impressions > 0 ? (agg.total_clicks / agg.total_impressions) * 100 : 0,
      cpc: agg.total_clicks > 0 ? agg.total_spend / agg.total_clicks : 0,
      cpm: agg.total_impressions > 0 ? (agg.total_spend / agg.total_impressions) * 1000 : 0,
      roas: agg.total_spend > 0 ? (agg.total_conversion_value || 0) / agg.total_spend : 0
    };
  },

  executiveData: signal(null), // Data for Executive dashboard (empresario)

  // Actions
  setMetrics(metrics) {
    this.metrics.value = metrics;
  },

  setAggregated(aggregated) {
    this.aggregated.value = aggregated;
  },

  setExecutiveData(execData) {
    this.executiveData.value = execData;
  },

  setLoading(loading) {
    this.isLoading.value = loading;
  },

  setError(error) {
    this.error.value = error;
  },

  clearError() {
    this.error.value = null;
  },

  // Get metric for a specific campaign
  getCampaignMetric(campaignId) {
    return this.metrics.value[campaignId] || null;
  }
};

// =======================================================
// AI Analysis Store
// =======================================================
export const aiAnalysisStore = {
  analyses: signal([]),
  currentAnalysis: signal(null),
  isGenerating: signal(false),
  progress: signal(0),
  status: signal('idle'), // idle, running, completed, error
  error: signal(null),
  chatHistory: signal([]),

  // Computed
  get latestAnalysis() {
    return this.analyses.value[0] || null;
  },

  get hasAnalyses() {
    return this.analyses.value.length > 0;
  },

  // Actions
  setAnalyses(analyses) {
    this.analyses.value = analyses;
  },

  addAnalysis(analysis) {
    this.analyses.value = [analysis, ...this.analyses.value];
  },

  setCurrentAnalysis(analysis) {
    this.currentAnalysis.value = analysis;
  },

  setGenerating(generating) {
    this.isGenerating.value = generating;
    if (generating) {
      this.status.value = 'running';
      this.progress.value = 0;
    }
  },

  setProgress(progress) {
    this.progress.value = Math.min(100, Math.max(0, progress));
  },

  setStatus(status) {
    this.status.value = status;
    if (status === 'completed') {
      this.isGenerating.value = false;
      this.progress.value = 100;
    } else if (status === 'error') {
      this.isGenerating.value = false;
    }
  },

  setError(error) {
    this.error.value = error;
    this.status.value = 'error';
    this.isGenerating.value = false;
  },

  clearError() {
    this.error.value = null;
  },

  addChatMessage(message) {
    this.chatHistory.value = [...this.chatHistory.value, message];
  },

  setChatHistory(history) {
    this.chatHistory.value = history;
  },

  clearChatHistory() {
    this.chatHistory.value = [];
  }
};

// =======================================================
// Credentials Store
// =======================================================
export const credentialsStore = {
  credentials: signal([]),
  nvidiaCredentials: signal(null),
  isLoading: signal(false),
  error: signal(null),
  validationStatus: signal({}), // keyed by credential_id

  // Computed
  get validCredentials() {
    return this.credentials.value.filter(c => c.is_valid);
  },

  get hasValidCredentials() {
    return this.validCredentials.length > 0;
  },

  get activeNvidiaCredential() {
    return this.nvidiaCredentials.value;
  },

  // Actions
  setCredentials(credentials) {
    this.credentials.value = credentials;
  },

  addCredential(credential) {
    this.credentials.value = [credential, ...this.credentials.value];
  },

  updateCredential(id, updates) {
    this.credentials.value = this.credentials.value.map(c =>
      c.id === id ? { ...c, ...updates } : c
    );
  },

  removeCredential(id) {
    this.credentials.value = this.credentials.value.filter(c => c.id !== id);
  },

  setNvidiaCredentials(creds) {
    this.nvidiaCredentials.value = creds;
  },

  setValidationStatus(credentialId, status) {
    this.validationStatus.value = {
      ...this.validationStatus.value,
      [credentialId]: status
    };
  },

  setLoading(loading) {
    this.isLoading.value = loading;
  },

  setError(error) {
    this.error.value = error;
  },

  clearError() {
    this.error.value = null;
  }
};

// =======================================================
// UI Store (Global UI State)
// =======================================================
export const uiStore = {
  sidebarOpen: signal(false),
  sidebarCollapsed: signal(false),
  currentPage: signal('dashboard'),
  modals: signal({}), // keyed by modal name
  toasts: signal([]),
  loadingStates: signal({}), // keyed by action name

  // Computed
  get activeModals() {
    return Object.entries(this.modals.value).filter(([_, open]) => open).map(([name]) => name);
  },

  // Actions
  toggleSidebar() {
    this.sidebarOpen.value = !this.sidebarOpen.value;
  },

  setSidebarOpen(open) {
    this.sidebarOpen.value = open;
  },

  toggleSidebarCollapsed() {
    this.sidebarCollapsed.value = !this.sidebarCollapsed.value;
  },

  setSidebarCollapsed(collapsed) {
    this.sidebarCollapsed.value = collapsed;
  },

  setCurrentPage(page) {
    this.currentPage.value = page;
  },

  openModal(name) {
    this.modals.value = { ...this.modals.value, [name]: true };
  },

  closeModal(name) {
    this.modals.value = { ...this.modals.value, [name]: false };
  },

  isModalOpen(name) {
    return !!this.modals.value[name];
  },

  showToast(toast) {
    const id = Date.now() + Math.random();
    this.toasts.value = [...this.toasts.value, { id, ...toast }];
    // Auto-dismiss after 5 seconds
    if (toast.duration !== 0) {
      setTimeout(() => this.dismissToast(id), toast.duration || 5000);
    }
    return id;
  },

  dismissToast(id) {
    this.toasts.value = this.toasts.value.filter(t => t.id !== id);
  },

  clearToasts() {
    this.toasts.value = [];
  },

  setLoading(action, loading) {
    this.loadingStates.value = { ...this.loadingStates.value, [action]: loading };
  },

  isLoading(action) {
    return !!this.loadingStates.value[action];
  }
};

// =======================================================
// Chat Store
// =======================================================
export const chatStore = {
  sessions: signal([]),
  currentSession: signal(null),
  messages: signal([]),
  isLoading: signal(false),
  error: signal(null),

  // Computed
  get currentSessionMessages() {
    const session = this.currentSession.value;
    if (!session) return [];
    return this.messages.value.filter(m => m.session_id === session.id);
  },

  // Actions
  setSessions(sessions) {
    this.sessions.value = sessions;
  },

  addSession(session) {
    this.sessions.value = [session, ...this.sessions.value];
  },

  setCurrentSession(session) {
    this.currentSession.value = session;
  },

  addMessage(message) {
    this.messages.value = [...this.messages.value, message];
  },

  setMessages(messages) {
    this.messages.value = messages;
  },

  setLoading(loading) {
    this.isLoading.value = loading;
  },

  setError(error) {
    this.error.value = error;
  },

  clearError() {
    this.error.value = null;
  }
};

// =======================================================
// Reports Store
// =======================================================
export const reportsStore = {
  reports: signal([]),
  currentReport: signal(null),
  isGenerating: signal(false),
  isLoading: signal(false),
  error: signal(null),

  // Computed
  get latestReport() {
    return this.reports.value[0] || null;
  },

  // Actions
  setReports(reports) {
    this.reports.value = reports;
  },

  addReport(report) {
    this.reports.value = [report, ...this.reports.value];
  },

  setCurrentReport(report) {
    this.currentReport.value = report;
  },

  setGenerating(generating) {
    this.isGenerating.value = generating;
  },

  setLoading(loading) {
    this.isLoading.value = loading;
  },

  setError(error) {
    this.error.value = error;
  },

  clearError() {
    this.error.value = null;
  },

  deleteReport(id) {
    this.reports.value = this.reports.value.filter(r => r.id !== id);
  }
};

// =======================================================
// Users Store (Admin User Management)
// =======================================================
export const usersStore = {
  users: signal([]),
  isLoading: signal(false),
  error: signal(null),

  // Computed
  get isAdmin() {
    return this.users.value.filter(u => u.role === 'admin').length;
  },

  // Actions
  setUsers(users) {
    this.users.value = users;
  },

  addUser(user) {
    this.users.value = [user, ...this.users.value];
  },

  removeUser(id) {
    this.users.value = this.users.value.filter(u => u.id !== id);
  },

  updateUser(id, updates) {
    this.users.value = this.users.value.map(u =>
      u.id === id ? { ...u, ...updates } : u
    );
  },

  setLoading(loading) {
    this.isLoading.value = loading;
  },

  setError(error) {
    this.error.value = error;
  },

  clearError() {
    this.error.value = null;
  }
};

// =======================================================
// Initialize all stores
// =======================================================
export function initializeStores() {
  authStore.init();
  // Restore selected account from localStorage
  const savedAccount = localStorage.getItem('advision_selected_account');
  const savedAccountName = localStorage.getItem('advision_selected_account_name');
  if (savedAccount) {
    campaignsStore.selectAccount(savedAccount, savedAccountName);
  }
}

// Export all stores as a single object for convenience
export const stores = {
  auth: authStore,
  campaigns: campaignsStore,
  metrics: metricsStore,
  aiAnalysis: aiAnalysisStore,
  credentials: credentialsStore,
  ui: uiStore,
  reports: reportsStore,
  chat: chatStore,
  users: usersStore
};

export default stores;
