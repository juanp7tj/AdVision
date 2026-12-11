/* =======================================================
   ADVISION PREMIUM - API Service
   Centralized HTTP client with interceptors, auth, and error handling
   ======================================================= */

import { authStore } from '../store/index.js';

// =======================================================
// Configuration
// =======================================================
const API_BASE = window.location.origin;
const DEFAULT_TIMEOUT = 30000;

// =======================================================
// Error Classes
// =======================================================
export class ApiError extends Error {
  constructor(message, status, data, originalError) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.originalError = originalError;
    this.requiresReauth = data?.requires_reauth === true;
  }
}

export class NetworkError extends Error {
  constructor(message, originalError) {
    super(message);
    this.name = 'NetworkError';
    this.originalError = originalError;
  }
}

export class TimeoutError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TimeoutError';
  }
}

// =======================================================
// Request/Response Interceptors
// =======================================================
const requestInterceptors = [];
const responseInterceptors = [];
const errorInterceptors = [];

export function addRequestInterceptor(interceptor) {
  requestInterceptors.push(interceptor);
}

export function addResponseInterceptor(interceptor) {
  responseInterceptors.push(interceptor);
}

export function addErrorInterceptor(interceptor) {
  errorInterceptors.push(interceptor);
}

// Built-in auth interceptor
addRequestInterceptor(async (config) => {
  const token = authStore.token.value;
  if (token && !config.headers?.Authorization) {
    config.headers = {
      ...config.headers,
      Authorization: `Bearer ${token}`
    };
  }
  return config;
});

// Built-in response interceptor for token expiration
addResponseInterceptor(async (response) => {
  if (response.status === 401) {
    const data = await response.clone().json().catch(() => ({}));
    if (data.requires_reauth || data.error?.includes('Invalid OAuth access token') || data.error?.includes('expired')) {
      authStore.clearAuth();
      // Dispatch custom event for auth expiration
      window.dispatchEvent(new CustomEvent('advision:auth-expired', { detail: data }));
      throw new ApiError('Sessão expirada. Faça login novamente.', 401, data);
    }
  }
  return response;
});

// Built-in error interceptor
addErrorInterceptor(async (error) => {
  if (error instanceof ApiError && error.requiresReauth) {
    authStore.clearAuth();
    window.dispatchEvent(new CustomEvent('advision:auth-expired', { detail: error.data }));
  }
  throw error;
});

// =======================================================
// Core Request Function
// =======================================================
async function request(config) {
  // Apply request interceptors
  let finalConfig = { ...config };
  for (const interceptor of requestInterceptors) {
    finalConfig = await interceptor(finalConfig) || finalConfig;
  }

  const { url, method = 'GET', headers = {}, body, params, timeout = DEFAULT_TIMEOUT, signal } = finalConfig;

  // Build URL with params
  let fullUrl = `${API_BASE}${url}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      fullUrl += `${fullUrl.includes('?') ? '&' : '?'}${queryString}`;
    }
  }

  // Prepare fetch options
  const fetchOptions = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    },
    signal
  };

  if (body !== undefined && method !== 'GET' && method !== 'HEAD') {
    fetchOptions.body = JSON.stringify(body);
  }

  // Create abort controller for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  // Merge signals
  if (signal) {
    signal.addEventListener('abort', () => controller.abort());
  }
  fetchOptions.signal = controller.signal;

  try {
    const response = await fetch(fullUrl, fetchOptions);
    clearTimeout(timeoutId);

    // Apply response interceptors
    let finalResponse = response;
    for (const interceptor of responseInterceptors) {
      finalResponse = await interceptor(finalResponse) || finalResponse;
    }

    // Handle error responses
    if (!finalResponse.ok) {
      let errorData = {};
      try {
        errorData = await finalResponse.json();
      } catch {
        errorData = { message: finalResponse.statusText };
      }

      const apiError = new ApiError(
        errorData.message || errorData.error || `HTTP ${finalResponse.status}`,
        finalResponse.status,
        errorData
      );

      // Apply error interceptors
      for (const interceptor of errorInterceptors) {
        try {
          await interceptor(apiError);
        } catch (e) {
          throw e;
        }
      }

      throw apiError;
    }

    // Parse response
    const contentType = finalResponse.headers.get('content-type');
    if (contentType?.includes('application/json')) {
      return await finalResponse.json();
    }
    return await finalResponse.text();
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof ApiError) {
      throw error;
    }

    if (error.name === 'AbortError') {
      throw new TimeoutError(`Request timeout after ${timeout}ms`);
    }

    throw new NetworkError(`Network error: ${error.message}`, error);
  }
}

// =======================================================
// HTTP Method Helpers
// =======================================================
export const api = {
  get: (url, config = {}) => request({ ...config, url, method: 'GET' }),
  post: (url, body, config = {}) => request({ ...config, url, method: 'POST', body }),
  put: (url, body, config = {}) => request({ ...config, url, method: 'PUT', body }),
  patch: (url, body, config = {}) => request({ ...config, url, method: 'PATCH', body }),
  delete: (url, config = {}) => request({ ...config, url, method: 'DELETE' })
};

// =======================================================
// API Endpoints
// =======================================================
export const endpoints = {
  // Auth
  auth: {
    login: (credentials) => api.post('/api/auth/login', credentials),
    register: (userData) => api.post('/api/auth/register', userData),
    me: () => api.get('/api/auth/me'),
    logout: () => api.post('/api/auth/logout'),
    refresh: () => api.post('/api/auth/refresh'),
    users: {
      list: () => api.get('/api/auth/users'),
      create: (data) => api.post('/api/auth/users', data),
      delete: (id) => api.delete(`/api/auth/users/${id}`)
    }
  },

  // Credentials
  credentials: {
    list: () => api.get('/api/credentials'),
    create: (data) => api.post('/api/credentials', data),
    update: (id, data) => api.put(`/api/credentials/${id}`, data),
    delete: (id) => api.delete(`/api/credentials/${id}`),
    validate: (id) => api.post(`/api/credentials/${id}/validate`),
    setDefault: (id) => api.post(`/api/credentials/${id}/set-default`)
  },

  // NVIDIA Credentials
  nvidia: {
    get: () => api.get('/api/nvidia/credentials'),
    create: (data) => api.post('/api/nvidia/credentials', data),
    update: (id, data) => api.put(`/api/nvidia/credentials/${id}`, data),
    validate: (id) => api.post(`/api/nvidia/credentials/${id}/validate`),
    delete: (id) => api.delete(`/api/nvidia/credentials/${id}`)
  },

  // Accounts
  accounts: {
    list: () => api.get('/api/accounts'),
    sync: () => api.post('/api/accounts/sync'),
    get: (id) => api.get(`/api/accounts/${id}`)
  },

  // Campaigns
  campaigns: {
    list: (params) => api.get('/api/campaigns', { params }),
    get: (id) => api.get(`/api/campaigns/${id}`),
    sync: () => api.post('/api/campaigns/sync')
  },

  // Metrics
  metrics: {
    get: (campaignId, params) => api.get(`/api/metrics/${campaignId}`, { params }),
    batch: (campaignIds, params) => api.post('/api/metrics/batch', { campaign_ids: campaignIds, ...params }),
    aggregated: (params) => api.get('/api/metrics/aggregated', { params })
  },

  // Executive Dashboard (simplified view for empresario)
  executivo: {
    dashboard: (params) => api.get('/api/executivo/dashboard', { params }),
    kpis: (params) => api.get('/api/executivo/kpis', { params })
  },

  // AI Analysis
  ai: {
    status: () => api.get('/api/ai/analysis/status'),
    executions: (params) => api.get('/api/ai/executions', { params }),
    generate: (data) => api.post('/api/ai/analyze', data),
    analysis: (params) => api.get('/api/ai/analysis', { params }),
    refresh: (data) => api.post('/api/ai/analysis/refresh', data),
    chat: (data) => api.post('/api/ai/chat', data),
    reports: {
      get: (executionId) => api.get(`/api/ai/report/${executionId}`),
      download: (executionId) => api.get(`/api/ai/report/${executionId}/download`, { headers: { Accept: 'application/pdf' } })
    }
  },

  // Chat (mounted at /api/ai/chat on backend)
  chat: {
    sessions: {
      list: (params) => api.get('/api/ai/chat/sessions', { params }),
      create: (data) => api.post('/api/ai/chat/sessions', data),
      get: (id) => api.get(`/api/ai/chat/sessions/${id}`),
      delete: (id) => api.delete(`/api/ai/chat/sessions/${id}`)
    },
    messages: {
      list: (sessionId) => api.get(`/api/ai/chat/sessions/${sessionId}/messages`),
      send: (sessionId, data) => api.post(`/api/ai/chat/sessions/${sessionId}/messages`, data)
    }
  },

  // Webhook
  webhook: {
    metaCredentials: (data) => api.post('/webhook/meta-credentials', data)
  }
};

// =======================================================
// Utility: Batch Request Helper
// =======================================================
export async function batchRequest(requests) {
  return Promise.allSettled(requests.map(r => api[r.method](r.url, r.body, r.config)));
}

// =======================================================
// Utility: Retry Helper
// =======================================================
export async function withRetry(fn, options = {}) {
  const { retries = 3, baseDelay = 1000, maxDelay = 10000, shouldRetry = () => true } = options;
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === retries) break;
      if (!shouldRetry(error)) break;

      const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

// =======================================================
// Initialize API (add global error handler)
// =======================================================
export function initializeApi() {
  // Handle global auth expiration
  window.addEventListener('advision:auth-expired', () => {
    // Redirect to login
    window.location.hash = 'login';
    // Show toast via UI store
    if (window.advisionStores?.ui) {
      window.advisionStores.ui.showToast({
        type: 'error',
        title: 'Sessão expirada',
        message: 'Sua sessão expirou. Faça login novamente.',
        duration: 0
      });
    }
  });

  console.log('[API] Initialized');
}

export default { api, endpoints, batchRequest, withRetry, initializeApi, ApiError, NetworkError, TimeoutError };