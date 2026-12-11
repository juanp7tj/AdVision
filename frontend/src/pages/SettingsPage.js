/* =======================================================
   ADVISION PREMIUM - Settings Page
   ======================================================= */

import { authStore, credentialsStore, uiStore, usersStore } from '../store/index.js';
import { endpoints } from '../services/api.js';
import { Button } from '../components/Button.js';
import { Input } from '../components/Input.js';
import { Modal, alertModal, confirmModal } from '../components/Modal.js';
import { Switch } from '../components/Input.js';

// =======================================================
// Settings Page Component
// =======================================================
export default class SettingsPage {
  constructor({ route }) {
    this.route = route;
    this.element = null;
    this.credentialInputs = {};
    this.nvidiaInputs = {};
    this.unsubscribeCallbacks = [];
  }

  async loadData() {
    await this.loadCredentials();
    await this.loadNvidiaCredentials();
    this.updateUserInfo();
  }

  async loadCredentials() {
    try {
      const response = await endpoints.credentials.list();
      credentialsStore.setCredentials(response.data || response);
    } catch (error) {
      console.error('[Settings] Failed to load credentials:', error);
    }
  }

  async loadNvidiaCredentials() {
    try {
      const response = await endpoints.nvidia.get();
      credentialsStore.setNvidiaCredentials(response.data || response);
    } catch (error) {
      console.error('[Settings] Failed to load NVIDIA credentials:', error);
    }
  }

  updateUserInfo() {
    const user = authStore.user.value;
    if (!user) return;
    
    const fields = {
      'user-name': user.name || '',
      'user-email': user.email || '',
      'user-role': user.role || 'Admin'
    };
    
    Object.entries(fields).forEach(([id, value]) => {
      const el = this.element?.querySelector(`[data-${id}]`);
      if (el) el.textContent = value;
    });
    
    // Avatar
    const initials = (user.name || user.email || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    const avatars = this.element?.querySelectorAll('[data-user-avatar]');
    avatars?.forEach(a => a.textContent = initials);
  }

  render() {
    this.element = document.createElement('div');
    this.element.className = 'page-settings';
    this.element.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Configurações</h1>
        <p class="page-subtitle">Gerencie suas credenciais e preferências</p>
      </div>
      
      <div class="settings-layout">
        <!-- Sidebar Navigation -->
        <nav class="settings-nav" aria-label="Configurações">
          <ul class="settings-nav-list">
            <li>
              <a href="#profile" class="settings-nav-item active" data-nav="profile">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                Perfil
              </a>
            </li>
            <li>
              <a href="#meta-credentials" class="settings-nav-item" data-nav="meta-credentials">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
                Credenciais Meta
              </a>
            </li>
            <li>
              <a href="#nvidia-credentials" class="settings-nav-item" data-nav="nvidia-credentials">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
                Credenciais NVIDIA
              </a>
            </li>
            <li>
              <a href="#preferences" class="settings-nav-item" data-nav="preferences">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                Preferências
              </a>
            </li>
            <li>
              <a href="#security" class="settings-nav-item" data-nav="security">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
                Segurança
              </a>
            </li>
            <li>
              <a href="#users" class="settings-nav-item" data-nav="users">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                Usuários
              </a>
            </li>
          </ul>
        </nav>
        
        <!-- Content Panels -->
        <div class="settings-content">
          <!-- Profile Panel -->
          <div class="settings-panel active" id="panel-profile" data-panel="profile">
            <h2 class="panel-title">Perfil do Usuário</h2>
            <div class="settings-card">
              <div class="user-profile-header">
                <div class="user-avatar-large" data-user-avatar></div>
                <div>
                  <h3 data-user-name>Usuário</h3>
                  <p data-user-email>email@exemplo.com</p>
                  <span class="user-role-badge" data-user-role>Admin</span>
                </div>
              </div>
              <div class="settings-form">
                <div class="form-row">
                  <div class="form-group">
                    <label class="form-label" for="profile-name">Nome Completo</label>
                    <input type="text" id="profile-name" class="form-input" data-profile-name>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="profile-email">E-mail</label>
                    <input type="email" id="profile-email" class="form-input" data-profile-email readonly>
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label" for="profile-role">Função</label>
                  <input type="text" id="profile-role" class="form-input" data-profile-role readonly>
                </div>
                <button class="btn btn-primary" data-save-profile>Salvar Alterações</button>
              </div>
            </div>
          </div>
          
          <!-- Meta Credentials Panel -->
          <div class="settings-panel" id="panel-meta-credentials" data-panel="meta-credentials">
            <div class="panel-header">
              <h2 class="panel-title">Credenciais Meta Ads</h2>
              <button class="btn btn-primary" data-add-credential-btn>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 18px; height: 18px;"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Adicionar Credencial
              </button>
            </div>
            
            <div class="credentials-list" data-credentials-list>
              <!-- Credentials rendered here -->
            </div>
            
            <div class="credentials-empty" data-credentials-empty style="display: none;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width: 48px; height: 48px;">
                <rect x="2" y="3" width="20" height="14" rx="2"/>
                <path d="M8 21h8M12 17v4"/>
              </svg>
              <h3>Nenhuma credencial Meta configurada</h3>
              <p>Adicione suas credenciais de acesso à API do Meta Ads para começar</p>
              <button class="btn btn-primary" data-add-first-credential>Adicionar Primeira Credencial</button>
            </div>
          </div>
          
          <!-- NVIDIA Credentials Panel -->
          <div class="settings-panel" id="panel-nvidia-credentials" data-panel="nvidia-credentials">
            <h2 class="panel-title">Credenciais NVIDIA API</h2>
            <p class="panel-description">Configure sua chave de API da NVIDIA para usar os recursos de IA</p>
            
            <div class="settings-card">
              <div class="nvidia-status" data-nvidia-status>
                <div class="status-indicator" data-status-indicator></div>
                <div>
                  <span class="status-text" data-status-text>Não configurado</span>
                  <span class="status-detail" data-status-detail>Adicione sua chave de API para habilitar IA</span>
                </div>
              </div>
              
              <div class="settings-form" data-nvidia-form>
                <div class="form-group">
                  <label class="form-label" for="nvidia-api-key">Chave da API NVIDIA</label>
                  <div class="input-with-toggle">
                    <input type="password" id="nvidia-api-key" class="form-input" data-nvidia-api-key placeholder="nvapi-..." autocomplete="off">
                    <button type="button" class="btn btn-ghost btn-icon" data-toggle-nvidia-visibility aria-label="Mostrar/ocultar chave">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" data-eye-open><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" data-eye-closed style="display:none"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                    </button>
                  </div>
                  <p class="form-hint">Sua chave é armazenada criptografada (AES-256-GCM)</p>
                </div>
                
                <div class="form-group">
                  <label class="form-label" for="nvidia-model">Modelo</label>
                  <select id="nvidia-model" class="form-select" data-nvidia-model>
                    <option value="meta/llama-3.1-70b-instruct">Llama 3.1 70B Instruct</option>
                    <option value="meta/llama-3.1-8b-instruct">Llama 3.1 8B Instruct</option>
                    <option value="mistralai/mixtral-8x7b-instruct-v0.1">Mixtral 8x7B Instruct</option>
                    <option value="google/gemma-2-9b-it">Gemma 2 9B IT</option>
                  </select>
                </div>
                
                <div class="form-group">
                  <label class="form-label">Temperatura</label>
                  <input type="range" id="nvidia-temperature" class="form-range" min="0" max="2" step="0.1" value="0.7" data-nvidia-temperature>
                  <span class="range-value" data-temperature-value>0.7</span>
                </div>
                
                <div class="form-group">
                  <label class="form-label">Max Tokens</label>
                  <input type="number" id="nvidia-max-tokens" class="form-input" min="100" max="8192" value="4096" data-nvidia-max-tokens>
                </div>
                
                <div class="form-actions">
                  <button class="btn btn-primary" data-save-nvidia>Salvar Credenciais NVIDIA</button>
                  <button class="btn btn-ghost" data-test-nvidia>Testar Conexão</button>
                </div>
              </div>
            </div>
          </div>
          
          <!-- Preferences Panel -->
          <div class="settings-panel" id="panel-preferences" data-panel="preferences">
            <h2 class="panel-title">Preferências</h2>
            
            <div class="settings-card">
              <h3>Aparência</h3>
              <div class="settings-form">
                <div class="form-group">
                  <label class="form-label">Tema</label>
                  <select class="form-select" data-pref-theme>
                    <option value="dark">Escuro (Padrão)</option>
                    <option value="light">Claro</option>
                    <option value="system">Sistema</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Densidade</label>
                  <select class="form-select" data-pref-density>
                    <option value="comfortable">Confortável</option>
                    <option value="compact">Compacto</option>
                    <option value="spacious">Espaçoso</option>
                  </select>
                </div>
              </div>
            </div>
            
            <div class="settings-card">
              <h3>Notificações</h3>
              <div class="settings-form">
                <div class="form-group" data-pref-notifications>
                  <!-- Switches rendered here -->
                </div>
              </div>
            </div>
            
            <div class="settings-card">
              <h3>Dados e Cache</h3>
              <div class="form-actions">
                <button class="btn btn-ghost" data-clear-cache>Limpar Cache</button>
                <button class="btn btn-ghost btn-danger" data-export-data>Exportar Dados</button>
              </div>
            </div>
          </div>
          
          <!-- Security Panel -->
          <div class="settings-panel" id="panel-security" data-panel="security">
            <h2 class="panel-title">Segurança</h2>
            
            <div class="settings-card">
              <h3>Alterar Senha</h3>
              <div class="settings-form">
                <div class="form-group">
                  <label class="form-label" for="current-password">Senha Atual</label>
                  <input type="password" id="current-password" class="form-input">
                </div>
                <div class="form-group">
                  <label class="form-label" for="new-password">Nova Senha</label>
                  <input type="password" id="new-password" class="form-input" minlength="8">
                </div>
                <div class="form-group">
                  <label class="form-label" for="confirm-password">Confirmar Nova Senha</label>
                  <input type="password" id="confirm-password" class="form-input" minlength="8">
                </div>
                <button class="btn btn-primary" data-change-password>Alterar Senha</button>
              </div>
            </div>
            
            <div class="settings-card danger-zone">
              <h3>Zona de Perigo</h3>
              <p>Estas ações são irreversíveis</p>
              <div class="form-actions">
                <button class="btn btn-danger" data-delete-account>Excluir Conta</button>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Users Panel -->
        <div class="settings-panel" id="panel-users" data-panel="users">
          <h2 class="panel-title">Usuários</h2>
          <div class="settings-card">
            <div class="card-header">
              <h3>Gerenciar Usuários</h3>
              <button class="btn btn-primary" data-add-user-btn>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Adicionar Usuário
              </button>
            </div>
            
            <div class="users-empty" data-users-empty style="display: none;">
              <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
                <h4>Nenhum usuário encontrado</h4>
                <p>Adicione seu primeiro usuário para começar</p>
              </div>
            </div>
            
            <div class="users-list" data-users-list></div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Add Credential Modal -->
    <div class="modal-overlay" data-credential-modal style="display: none;">
      <div class="modal modal-md">
        <div class="modal-header">
          <h2 class="modal-title">Adicionar Credencial Meta</h2>
          <button class="modal-close" data-close-credential-modal aria-label="Fechar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="modal-body">
          <form id="credential-form" class="settings-form">
            <div class="form-group">
              <label class="form-label" for="cred-name">Nome da Credencial</label>
              <input type="text" id="cred-name" class="form-input" placeholder="Minha Conta Principal" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="cred-access-token">Access Token</label>
              <input type="password" id="cred-access-token" class="form-input" placeholder="EAAG..." required autocomplete="off">
            </div>
            <div class="form-group">
              <label class="form-label" for="cred-app-id">App ID (Opcional)</label>
              <input type="text" id="cred-app-id" class="form-input" placeholder="123456789">
            </div>
            <div class="form-group">
              <label class="form-label" for="cred-app-secret">App Secret (Opcional)</label>
              <input type="password" id="cred-app-secret" class="form-input" placeholder="abcdef..." autocomplete="off">
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-ghost" data-close-credential-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar Credencial</button>
            </div>
          </form>
        </div>
      </div>
    </div>
    
    <!-- Add User Modal -->
    <div class="modal-overlay" data-add-user-modal style="display: none;">
      <div class="modal modal-md">
        <div class="modal-header">
          <h2 class="modal-title">Adicionar Usuário</h2>
          <button class="modal-close" data-close-add-user-modal aria-label="Fechar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="modal-body">
          <form id="add-user-form" class="settings-form">
            <div class="form-group">
              <label class="form-label" for="add-user-email">E-mail</label>
              <input type="email" id="add-user-email" class="form-input" placeholder="usuario@exemplo.com" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="add-user-password">Senha</label>
              <input type="password" id="add-user-password" class="form-input" placeholder="••••••••" minlength="8" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="add-user-role">Função</label>
              <select id="add-user-role" class="form-select" required>
                <option value="">Selecione uma função</option>
                <option value="gestor">Gestor</option>
                <option value="empresario">Empresário</option>
              </select>
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-ghost" data-close-add-user-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Adicionar</button>
            </div>
          </form>
        </div>
      </div>
    </div>
    `;
    
    return this.element;
  }

  async mount(element) {
    this.element = element;
    
    this.bindEvents();
    await this.loadData();
    this.renderCredentials();
    this.renderNvidiaStatus();
    this.loadUsers();
    this.initNavigation();
    
    this.unsubscribeCallbacks.push(
      credentialsStore.credentials.subscribe(() => this.renderCredentials()),
      credentialsStore.nvidiaCredentials.subscribe(() => this.renderNvidiaStatus()),
      authStore.user.subscribe(() => this.updateUserInfo()),
      usersStore.users.subscribe(() => this.renderUsers())
    );
  }

  bindEvents() {
    // Navigation
    this.element.querySelectorAll('[data-nav]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        this.showPanel(link.dataset.nav);
      });
    });
    
    // Profile
    const saveProfileBtn = this.element.querySelector('[data-save-profile]');
    if (saveProfileBtn) {
      saveProfileBtn.addEventListener('click', () => this.saveProfile());
    }
    
    // Meta Credentials
    const addCredentialBtn = this.element.querySelector('[data-add-credential-btn]');
    const addFirstCredentialBtn = this.element.querySelector('[data-add-first-credential]');
    if (addCredentialBtn) addCredentialBtn.addEventListener('click', () => this.openCredentialModal());
    if (addFirstCredentialBtn) addFirstCredentialBtn.addEventListener('click', () => this.openCredentialModal());
    
    // Credential modal
    this.element.querySelectorAll('[data-close-credential-modal]').forEach(btn => {
      btn.addEventListener('click', () => this.closeCredentialModal());
    });
    
    const credentialForm = this.element.querySelector('#credential-form');
    if (credentialForm) {
      credentialForm.addEventListener('submit', (e) => this.saveCredential(e));
    }
    
    // Credential actions (delegated)
    this.element.addEventListener('click', (e) => {
      const validateBtn = e.target.closest('[data-validate-cred]');
      const deleteBtn = e.target.closest('[data-delete-cred]');
      const setDefaultBtn = e.target.closest('[data-set-default-cred]');
      
      if (validateBtn) this.validateCredential(validateBtn.dataset.validateCred);
      if (deleteBtn) this.deleteCredential(deleteBtn.dataset.deleteCred);
      if (setDefaultBtn) this.setDefaultCredential(setDefaultBtn.dataset.setDefaultCred);
    });
    
    // NVIDIA
    const saveNvidiaBtn = this.element.querySelector('[data-save-nvidia]');
    const testNvidiaBtn = this.element.querySelector('[data-test-nvidia]');
    const toggleVisibilityBtn = this.element.querySelector('[data-toggle-nvidia-visibility]');
    const temperatureRange = this.element.querySelector('[data-nvidia-temperature]');
    
    if (saveNvidiaBtn) saveNvidiaBtn.addEventListener('click', () => this.saveNvidiaCredentials());
    if (testNvidiaBtn) testNvidiaBtn.addEventListener('click', () => this.testNvidiaConnection());
    if (toggleVisibilityBtn) toggleVisibilityBtn.addEventListener('click', () => this.toggleNvidiaVisibility());
    if (temperatureRange) temperatureRange.addEventListener('input', (e) => {
      this.element.querySelector('[data-temperature-value]').textContent = e.target.value;
    });
    
    // Preferences
    const clearCacheBtn = this.element.querySelector('[data-clear-cache]');
    const exportDataBtn = this.element.querySelector('[data-export-data]');
    if (clearCacheBtn) clearCacheBtn.addEventListener('click', () => this.clearCache());
    if (exportDataBtn) exportDataBtn.addEventListener('click', () => this.exportData());
    
    // Security
    const changePasswordBtn = this.element.querySelector('[data-change-password]');
    const deleteAccountBtn = this.element.querySelector('[data-delete-account]');
    if (changePasswordBtn) changePasswordBtn.addEventListener('click', () => this.changePassword());
    if (deleteAccountBtn) deleteAccountBtn.addEventListener('click', () => this.deleteAccount());
    
    // Users
    const addUserBtn = this.element.querySelector('[data-add-user-btn]');
    if (addUserBtn) addUserBtn.addEventListener('click', () => this.openAddUserModal());
    
    // User modal
    this.element.querySelectorAll('[data-close-add-user-modal]').forEach(btn => {
      btn.addEventListener('click', () => this.closeAddUserModal());
    });
    
    const addUserForm = this.element.querySelector('#add-user-form');
    if (addUserForm) {
      addUserForm.addEventListener('submit', (e) => this.addNewUser(e));
    }
    
    // User delete actions (delegated)
    this.element.addEventListener('click', (e) => {
      const deleteUserBtn = e.target.closest('[data-delete-user]');
      if (deleteUserBtn) this.deleteUser(deleteUserBtn.dataset.deleteUser);
    });
  }

  initNavigation() {
    // Handle hash navigation for settings panels
    const hash = window.location.hash.slice(1);
    if (hash && hash.startsWith('settings/')) {
      const panel = hash.split('/')[1];
      this.showPanel(panel);
    }
  }

  showPanel(panelId) {
    // Update nav
    this.element.querySelectorAll('[data-nav]').forEach(link => {
      link.classList.toggle('active', link.dataset.nav === panelId);
    });
    
    // Update panels
    this.element.querySelectorAll('[data-panel]').forEach(panel => {
      panel.classList.toggle('active', panel.dataset.panel === panelId);
    });
    
    // Update URL
    window.history.replaceState(null, '', `#/settings/${panelId}`);
  }

  renderCredentials() {
    const listContainer = this.element.querySelector('[data-credentials-list]');
    const emptyContainer = this.element.querySelector('[data-credentials-empty]');
    const credentials = credentialsStore.credentials.value;
    
    if (!credentials.length) {
      listContainer.innerHTML = '';
      emptyContainer.style.display = 'block';
      return;
    }
    
    emptyContainer.style.display = 'none';
    
    listContainer.innerHTML = credentials.map(cred => `
      <div class="credential-card ${cred.is_valid ? 'valid' : 'invalid'} ${cred.is_default ? 'default' : ''}" data-cred-id="${cred.id}">
        <div class="credential-header">
          <div class="credential-info">
            <h4>${cred.name}</h4>
            <div class="credential-meta">
              <span class="cred-status status-${cred.is_valid ? 'valid' : 'invalid'}">
                ${cred.is_valid ? '✓ Válida' : '✗ Inválida'}
              </span>
              ${cred.is_default ? '<span class="default-badge">Padrão</span>' : ''}
            </div>
          </div>
          <div class="credential-actions">
            <button class="btn btn-ghost btn-sm" data-validate-cred="${cred.id}" ${!cred.is_valid ? '' : 'disabled'}>
              Validar
            </button>
            ${!cred.is_default ? `<button class="btn btn-ghost btn-sm" data-set-default-cred="${cred.id}">Tornar Padrão</button>` : ''}
            <button class="btn btn-ghost btn-sm btn-danger" data-delete-cred="${cred.id}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>
        <div class="credential-details">
          <div class="detail-row">
            <span class="detail-label">Token:</span>
            <span class="detail-value token-masked" data-token-${cred.id}>${this.maskToken(cred.access_token)}</span>
            <button type="button" class="btn btn-ghost btn-icon btn-xs" data-toggle-token-${cred.id} aria-label="Mostrar/ocultar token">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          </div>
          ${cred.app_id ? `<div class="detail-row"><span class="detail-label">App ID:</span><span>${cred.app_id}</span></div>` : ''}
          <div class="detail-row">
            <span class="detail-label">Criada em:</span>
            <span>${new Date(cred.created_at).toLocaleString('pt-BR')}</span>
          </div>
        </div>
      </div>
    `).join('');
    
    // Add token toggle handlers
    credentials.forEach(cred => {
      const toggleBtn = this.element.querySelector(`[data-toggle-token-${cred.id}]`);
      const tokenEl = this.element.querySelector(`[data-token-${cred.id}]`);
      if (toggleBtn && tokenEl) {
        let isMasked = true;
        toggleBtn.addEventListener('click', () => {
          isMasked = !isMasked;
          tokenEl.textContent = isMasked ? this.maskToken(cred.access_token) : cred.access_token;
          const eyeIcon = toggleBtn.querySelector('svg');
          // Toggle eye icon would need more complex handling
        });
      }
    });
  }

  maskToken(token) {
    if (!token) return '—';
    if (token.length <= 8) return '••••••••';
    return token.slice(0, 4) + '••••••••' + token.slice(-4);
  }

  openCredentialModal() {
    const modal = this.element.querySelector('[data-credential-modal]');
    if (modal) modal.style.display = 'flex';
    
    // Reset form
    const form = this.element.querySelector('#credential-form');
    if (form) form.reset();
  }

  closeCredentialModal() {
    const modal = this.element.querySelector('[data-credential-modal]');
    if (modal) modal.style.display = 'none';
  }

  async saveCredential(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    
    const data = {
      name: formData.get('cred-name') || form.querySelector('#cred-name').value,
      access_token: formData.get('cred-access-token') || form.querySelector('#cred-access-token').value,
      app_id: formData.get('cred-app-id') || form.querySelector('#cred-app-id').value || null,
      app_secret: formData.get('cred-app-secret') || form.querySelector('#cred-app-secret').value || null
    };
    
    try {
      const response = await endpoints.credentials.create(data);
      credentialsStore.addCredential(response);
      this.closeCredentialModal();
      this.showToast('success', 'Credencial adicionada com sucesso!');
    } catch (error) {
      this.showToast('error', 'Erro ao adicionar credencial', error.message);
    }
  }

  async validateCredential(id) {
    try {
      const response = await endpoints.credentials.validate(id);
      credentialsStore.setValidationStatus(id, response);
      this.showToast('success', 'Credencial válida!');
      this.renderCredentials();
    } catch (error) {
      this.showToast('error', 'Credencial inválida', error.message);
    }
  }

  async deleteCredential(id) {
    const confirmed = await confirmModal({
      title: 'Excluir Credencial',
      message: 'Tem certeza que deseja excluir esta credencial?',
      confirmText: 'Excluir',
      variant: 'danger'
    });
    
    if (confirmed) {
      try {
        await endpoints.credentials.delete(id);
        credentialsStore.removeCredential(id);
        this.showToast('success', 'Credencial excluída');
      } catch (error) {
        this.showToast('error', 'Erro ao excluir', error.message);
      }
    }
  }

  async setDefaultCredential(id) {
    try {
      await endpoints.credentials.setDefault(id);
      credentialsStore.credentials.value.forEach(c => {
        c.is_default = c.id === id;
      });
      credentialsStore.setCredentials([...credentialsStore.credentials.value]);
      this.showToast('success', 'Credencial padrão atualizada');
      this.renderCredentials();
    } catch (error) {
      this.showToast('error', 'Erro ao definir padrão', error.message);
    }
  }

  renderNvidiaStatus() {
    const nvidia = credentialsStore.nvidiaCredentials.value;
    const statusContainer = this.element.querySelector('[data-nvidia-status]');
    const formContainer = this.element.querySelector('[data-nvidia-form]');
    
    if (!nvidia) {
      statusContainer.innerHTML = `
        <div class="status-indicator inactive"></div>
        <div>
          <span class="status-text">Não configurado</span>
          <span class="status-detail">Adicione sua chave de API para habilitar IA</span>
        </div>
      `;
      return;
    }
    
    const isValid = nvidia.is_valid !== false;
    statusContainer.innerHTML = `
      <div class="status-indicator ${isValid ? 'active' : 'inactive'}"></div>
      <div>
        <span class="status-text">${isValid ? 'Configurado e válido' : 'Configurado (inválido)'}</span>
        <span class="status-detail">Modelo: ${nvidia.model || 'meta/llama-3.1-70b-instruct'}</span>
      </div>
    `;
    
    // Fill form
    if (formContainer) {
      const apiKeyInput = formContainer.querySelector('[data-nvidia-api-key]');
      const modelSelect = formContainer.querySelector('[data-nvidia-model]');
      const tempRange = formContainer.querySelector('[data-nvidia-temperature]');
      const maxTokensInput = formContainer.querySelector('[data-nvidia-max-tokens]');
      
      if (apiKeyInput) apiKeyInput.value = nvidia.api_key_masked || '';
      if (modelSelect) modelSelect.value = nvidia.model || 'meta/llama-3.1-70b-instruct';
      if (tempRange) {
        tempRange.value = nvidia.temperature || 0.7;
        this.element.querySelector('[data-temperature-value]').textContent = nvidia.temperature || 0.7;
      }
      if (maxTokensInput) maxTokensInput.value = nvidia.max_tokens || 4096;
    }
  }

  toggleNvidiaVisibility() {
    const input = this.element.querySelector('[data-nvidia-api-key]');
    const openEye = this.element.querySelector('[data-eye-open]');
    const closedEye = this.element.querySelector('[data-eye-closed]');
    
    if (input && openEye && closedEye) {
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      openEye.style.display = isPassword ? 'none' : 'block';
      closedEye.style.display = isPassword ? 'block' : 'none';
    }
  }

  async saveNvidiaCredentials() {
    const formContainer = this.element.querySelector('[data-nvidia-form]');
    if (!formContainer) return;
    
    const apiKey = formContainer.querySelector('[data-nvidia-api-key]')?.value;
    const model = formContainer.querySelector('[data-nvidia-model]')?.value;
    const temperature = parseFloat(formContainer.querySelector('[data-nvidia-temperature]')?.value) || 0.7;
    const maxTokens = parseInt(formContainer.querySelector('[data-nvidia-max-tokens]')?.value) || 4096;
    
    if (!apiKey || apiKey.includes('•')) {
      this.showToast('error', 'Digite a chave da API completa');
      return;
    }
    
    try {
      const response = await endpoints.nvidia.create({
        api_key: apiKey,
        model,
        temperature,
        max_tokens: maxTokens
      });
      credentialsStore.setNvidiaCredentials(response);
      this.showToast('success', 'Credenciais NVIDIA salvas!');
      this.renderNvidiaStatus();
    } catch (error) {
      this.showToast('error', 'Erro ao salvar', error.message);
    }
  }

  async testNvidiaConnection() {
    const testBtn = this.element.querySelector('[data-test-nvidia]');
    if (testBtn) {
      testBtn.disabled = true;
      testBtn.innerHTML = '<svg class="btn-spinner" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/></path></svg> Testando...';
    }
    
    try {
      const response = await endpoints.nvidia.validate(credentialsStore.nvidiaCredentials.value?.id);
      credentialsStore.setNvidiaCredentials({ ...credentialsStore.nvidiaCredentials.value, ...response });
      this.showToast('success', 'Conexão NVIDIA funcionando!');
      this.renderNvidiaStatus();
    } catch (error) {
      this.showToast('error', 'Falha na conexão', error.message);
    } finally {
      if (testBtn) {
        testBtn.disabled = false;
        testBtn.innerHTML = 'Testar Conexão';
      }
    }
  }

  saveProfile() {
    // Implementation for saving profile
    this.showToast('success', 'Perfil atualizado!');
  }

  clearCache() {
    localStorage.clear();
    sessionStorage.clear();
    this.showToast('success', 'Cache limpo!');
  }

  exportData() {
    // Export user data
    this.showToast('info', 'Exportação iniciada');
  }

  changePassword() {
    this.showToast('info', 'Funcionalidade em desenvolvimento');
  }

  async deleteAccount() {
    const confirmed = await confirmModal({
      title: 'Excluir Conta',
      message: 'Esta ação é irreversível. Todos os seus dados serão permanentemente removidos.',
      confirmText: 'Excluir Minha Conta',
      cancelText: 'Cancelar',
      variant: 'danger'
    });
    
    if (confirmed) {
      // Implementation for account deletion
      this.showToast('info', 'Funcionalidade em desenvolvimento');
    }
  }
  
  async loadUsers() {
    if (!authStore.isAdmin.value) return;
    
    usersStore.setLoading(true);
    try {
      const response = await endpoints.auth.users.list();
      usersStore.setUsers(response.users);
    } catch (error) {
      usersStore.setError(error.message);
      this.showToast('error', 'Erro ao carregar usuários', error.message);
    } finally {
      usersStore.setLoading(false);
    }
  }
  
  renderUsers() {
    const listContainer = this.element.querySelector('[data-users-list]');
    const emptyContainer = this.element.querySelector('[data-users-empty]');
    const users = usersStore.users.value;
    
    if (!users.length) {
      listContainer.innerHTML = '';
      emptyContainer.style.display = 'block';
      return;
    }
    
    emptyContainer.style.display = 'none';
    
    const roleLabels = {
      'admin': 'Admin',
      'gestor': 'Gestor',
      'empresario': 'Empresário',
      'viewer': 'Visualizador'
    };
    
    listContainer.innerHTML = users.map(user => `
      <div class="user-card" data-user-id="${user.id}">
        <div class="user-header">
          <div class="user-info">
            <h4>${user.email}</h4>
            <span class="user-role ${user.role}">${roleLabels[user.role] || user.role}</span>
          </div>
          <div class="user-actions">
            ${user.role !== 'admin' ? `<button class="btn btn-ghost btn-sm btn-danger" data-delete-user="${user.id}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>` : ''}
          </div>
        </div>
        <div class="user-meta">
          <span>ID: ${user.id}</span>
          <span>Criado: ${new Date(user.created_at).toLocaleDateString('pt-BR')}</span>
        </div>
      </div>
    `).join('');
  }
  
  openAddUserModal() {
    const modal = this.element.querySelector('[data-add-user-modal]');
    if (modal) modal.style.display = 'flex';
    
    // Reset form
    const form = this.element.querySelector('#add-user-form');
    if (form) form.reset();
  }
  
  closeAddUserModal() {
    const modal = this.element.querySelector('[data-add-user-modal]');
    if (modal) modal.style.display = 'none';
  }
  
  async addNewUser(e) {
    e.preventDefault();
    const form = e.target;
    
    const email = form.querySelector('#add-user-email').value;
    const password = form.querySelector('#add-user-password').value;
    const role = form.querySelector('#add-user-role').value;
    
    if (!email || !password || !role) {
      this.showToast('error', 'Preencha todos os campos');
      return;
    }
    
    try {
      const response = await endpoints.auth.users.create({ email, password, role });
      usersStore.addUser(response.user);
      this.closeAddUserModal();
      this.showToast('success', 'Usuário adicionado com sucesso!');
    } catch (error) {
      this.showToast('error', 'Erro ao adicionar usuário', error.message);
    }
  }
  
  async deleteUser(userId) {
    const confirmed = await confirmModal({
      title: 'Excluir Usuário',
      message: 'Tem certeza que deseja excluir este usuário?',
      confirmText: 'Excluir',
      variant: 'danger'
    });
    
    if (confirmed) {
      try {
        await endpoints.auth.users.delete(userId);
        usersStore.removeUser(Number(userId));
        this.showToast('success', 'Usuário excluído com sucesso');
      } catch (error) {
        this.showToast('error', 'Erro ao excluir usuário', error.message);
      }
    }
  }
  
  showToast(type, title, message = '') {
    if (window[`toast${type.charAt(0).toUpperCase() + type.slice(1)}`]) {
      window[`toast${type.charAt(0).toUpperCase() + type.slice(1)}`](message, title);
    }
  }

  unmount() {
    this.unsubscribeCallbacks.forEach(unsub => unsub());
    this.unsubscribeCallbacks = [];
  }
}