const fs = require('fs');

// 1. Add Chat menu item to index.html
let htmlContent = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\index.html', 'utf8');

// Add chat menu item after Analytics
const oldMenu = `<a href="#" class="menu-item" data-page="analytics">
                    <i>📈</i>
                    <span>Análises</span>
                </a>
                <a href="#" class="menu-item" data-page="reports">`;

const newMenu = `<a href="#" class="menu-item" data-page="analytics">
                    <i>📈</i>
                    <span>Análises</span>
                </a>
                <a href="#" class="menu-item" data-page="chat">
                    <i>💬</i>
                    <span>Chat IA</span>
                </a>
                <a href="#" class="menu-item" data-page="reports">`;

htmlContent = htmlContent.replace(oldMenu, newMenu);

// Add Chat page before Reports page
const oldReportsPage = `<!-- Relatórios Page -->
            <section id="page-reports" class="page">`;

const newChatPage = `<!-- Chat IA Page -->
            <section id="page-chat" class="page">
                <header>
                    <div>
                        <h1>Chat com IA</h1>
                        <p>Converse com a IA sobre suas métricas e campanhas Meta Ads</p>
                    </div>
                    <div class="account-info" style="display: flex; align-items: center; gap: var(--spacing-md);">
                        <select class="filter-select" id="chat-account-selector" style="min-width: 200px;">
                            <option value="">Carregando contas...</option>
                        </select>
                        <button class="btn-submit" id="chat-new-session-btn" style="display: inline-flex; gap: var(--spacing-sm);">
                            <span>➕</span>
                            <span>Nova Conversa</span>
                        </button>
                    </div>
                </header>

                <div class="chat-container">
                    <div class="chat-sidebar" id="chat-sidebar">
                        <div class="chat-sessions-header">
                            <h3>Conversas</h3>
                        </div>
                        <div class="chat-sessions-list" id="chat-sessions-list">
                            <div class="empty-state" style="padding: var(--spacing-lg);">
                                <div class="empty-state-icon">💬</div>
                                <p>Nenhuma conversa iniciada</p>
                                <button class="btn-submit" onclick="startNewChat()" style="margin-top: var(--spacing-md); width: 100%;">Iniciar Nova Conversa</button>
                            </div>
                        </div>
                    </div>

                    <div class="chat-main" id="chat-main">
                        <div class="chat-welcome" id="chat-welcome">
                            <div class="welcome-icon">🤖</div>
                            <h2>ADVision AI Assistant</h2>
                            <p>Selecione uma conta e inicie uma conversa para analisar suas métricas Meta Ads</p>
                            <div class="welcome-suggestions">
                                <h4>Sugestões:</h4>
                                <div class="suggestion-chips">
                                    <button class="suggestion-chip" data-prompt="Qual é o resumo geral da performance da conta?">📊 Resumo Geral</button>
                                    <button class="suggestion-chip" data-prompt="Quais campanhas estão com melhor ROAS?">🏆 Melhores Campanhas</button>
                                    <button class="suggestion-chip" data-prompt="Onde estou gastando mais sem retorno?">💸 Gasto Ineficiente</button>
                                    <button class="suggestion-chip" data-prompt="Quais anúncios têm maior CTR?">🎯 Top Anúncios</button>
                                    <button class="suggestion-chip" data-prompt="Qual a tendência de CPA nos últimos 30 dias?">📈 Tendência CPA</button>
                                    <button class="suggestion-chip" data-prompt="Recomende otimizações para melhorar ROAS">⚡ Otimizações</button>
                                </div>
                            </div>
                        </div>

                        <div class="chat-session" id="chat-session" style="display: none;">
                            <div class="chat-messages" id="chat-messages"></div>
                            <div class="chat-typing-indicator" id="chat-typing" style="display: none;">
                                <div class="typing-dots"><span></span><span></span><span></span></div>
                                <span>IA analisando suas métricas...</span>
                            </div>
                            <div class="chat-input-area">
                                <div class="chat-input-wrapper">
                                    <textarea id="chat-input" placeholder="Pergunte sobre suas métricas, campanhas, anúncios..." rows="1"></textarea>
                                    <button class="chat-send-btn" id="chat-send-btn" aria-label="Enviar">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <line x1="22" y1="2" x2="11" y2="13"></line>
                                            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                                        </svg>
                                    </button>
                                </div>
                                <div class="chat-input-hint">Pressione Enter para enviar, Shift+Enter para nova linha</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Relatórios Page -->
            <section id="page-reports" class="page">`;

htmlContent = htmlContent.replace(oldReportsPage, newChatPage);

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\index.html', htmlContent);
console.log('index.html updated with Chat page');

// 2. Add Chat styles to styles.css
let cssContent = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\styles.css', 'utf8');

const chatStyles = `
/* =======================================================
   CHAT IA STYLES
   ======================================================= */

.chat-container {
    display: grid;
    grid-template-columns: 280px 1fr;
    height: calc(100vh - 200px);
    min-height: 600px;
    gap: var(--spacing-lg);
    margin-top: var(--spacing-lg);
}

.chat-sidebar {
    background: var(--card-bg);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.chat-sessions-header {
    padding: var(--spacing-md) var(--spacing-lg);
    border-bottom: 1px solid var(--border-color);
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.chat-sessions-header h3 {
    font-size: 0.9rem;
    color: var(--neon-green);
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.chat-sessions-list {
    flex: 1;
    overflow-y: auto;
    padding: var(--spacing-sm);
}

.chat-session-item {
    padding: var(--spacing-md);
    border-radius: var(--radius-md);
    cursor: pointer;
    transition: all 0.2s ease;
    border: 1px solid transparent;
    margin-bottom: var(--spacing-xs);
}

.chat-session-item:hover {
    background: var(--purple-weak);
    border-color: var(--purple-primary);
}

.chat-session-item.active {
    background: var(--purple-weak);
    border-color: var(--purple-primary);
}

.chat-session-title {
    font-weight: 600;
    color: var(--white);
    font-size: 0.85rem;
    margin-bottom: var(--spacing-xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.chat-session-preview {
    font-size: 0.75rem;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.chat-session-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: var(--spacing-xs);
    font-size: 0.7rem;
    color: var(--text-secondary);
}

.chat-main {
    display: flex;
    flex-direction: column;
    background: var(--card-bg);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    overflow: hidden;
    min-width: 0;
}

.chat-welcome {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: var(--spacing-xxl);
    text-align: center;
}

.welcome-icon {
    font-size: 4rem;
    margin-bottom: var(--spacing-lg);
    opacity: 0.5;
}

.chat-welcome h2 {
    font-size: 1.5rem;
    margin-bottom: var(--spacing-sm);
    background: var(--gradient-purple);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
}

.chat-welcome p {
    color: var(--text-secondary);
    margin-bottom: var(--spacing-xl);
    max-width: 400px;
}

.welcome-suggestions h4 {
    color: var(--text-secondary);
    font-size: 0.85rem;
    margin-bottom: var(--spacing-md);
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.suggestion-chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-sm);
    justify-content: center;
    max-width: 600px;
}

.suggestion-chip {
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-full);
    padding: var(--spacing-sm) var(--spacing-md);
    color: var(--white);
    font-size: 0.8rem;
    cursor: pointer;
    transition: all 0.2s ease;
    white-space: nowrap;
}

.suggestion-chip:hover {
    border-color: var(--purple-primary);
    background: var(--purple-weak);
}

.chat-session {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}

.chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: var(--spacing-lg);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-md);
}

.chat-message {
    display: flex;
    gap: var(--spacing-md);
    max-width: 85%;
    animation: fadeIn 0.3s ease;
}

.chat-message.user {
    align-self: flex-end;
    flex-direction: row-reverse;
}

.chat-message.assistant {
    align-self: flex-start;
}

.chat-message-avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1rem;
    flex-shrink: 0;
    margin-top: 2px;
}

.chat-message.user .chat-message-avatar {
    background: var(--purple-primary);
    color: var(--white);
}

.chat-message.assistant .chat-message-avatar {
    background: var(--neon-green);
    color: var(--bg-primary);
}

.chat-message-content {
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    padding: var(--spacing-md) var(--spacing-lg);
    position: relative;
}

.chat-message.user .chat-message-content {
    background: var(--purple-weak);
    border-color: var(--purple-primary);
    border-bottom-right-radius: var(--radius-sm);
}

.chat-message.assistant .chat-message-content {
    border-bottom-left-radius: var(--radius-sm);
}

.chat-message-text {
    color: var(--white);
    line-height: 1.6;
    white-space: pre-wrap;
    word-wrap: break-word;
}

.chat-message-text code {
    background: var(--bg-primary);
    padding: 2px 6px;
    border-radius: var(--radius-sm);
    font-family: 'Monaco', 'Consolas', monospace;
    font-size: 0.85em;
    color: var(--neon-green);
}

.chat-message-text pre {
    background: var(--bg-primary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-md);
    padding: var(--spacing-md);
    overflow-x: auto;
    margin: var(--spacing-sm) 0;
}

.chat-message-text pre code {
    background: transparent;
    padding: 0;
    color: var(--white);
}

.chat-message-time {
    font-size: 0.65rem;
    color: var(--text-secondary);
    margin-top: var(--spacing-xs);
    text-align: right;
}

.chat-message.user .chat-message-time {
    text-align: left;
}

.chat-typing-indicator {
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
    padding: var(--spacing-md) var(--spacing-lg);
    color: var(--text-secondary);
    font-size: 0.85rem;
}

.typing-dots {
    display: flex;
    gap: 4px;
}

.typing-dots span {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--purple-primary);
    animation: typingBounce 1.4s infinite ease-in-out;
}

.typing-dots span:nth-child(2) { animation-delay: 0.2s; }
.typing-dots span:nth-child(3) { animation-delay: 0.4s; }

@keyframes typingBounce {
    0%, 60%, 100% { transform: translateY(0); }
    30% { transform: translateY(-6px); }
}

.chat-input-area {
    padding: var(--spacing-md) var(--spacing-lg);
    border-top: 1px solid var(--border-color);
    background: var(--bg-secondary);
}

.chat-input-wrapper {
    display: flex;
    gap: var(--spacing-sm);
    align-items: flex-end;
}

.chat-input-wrapper textarea {
    flex: 1;
    background: var(--bg-primary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    padding: var(--spacing-md);
    color: var(--white);
    font-family: inherit;
    font-size: 0.9rem;
    line-height: 1.5;
    resize: none;
    min-height: 48px;
    max-height: 150px;
    transition: border-color 0.2s ease;
}

.chat-input-wrapper textarea:focus {
    outline: none;
    border-color: var(--purple-primary);
}

.chat-input-wrapper textarea::placeholder {
    color: var(--text-secondary);
}

.chat-send-btn {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: var(--gradient-purple);
    border: none;
    color: var(--white);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s ease;
    flex-shrink: 0;
}

.chat-send-btn:hover {
    transform: scale(1.05);
    box-shadow: var(--shadow-glow);
}

.chat-send-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
}

.chat-input-hint {
    font-size: 0.7rem;
    color: var(--text-secondary);
    margin-top: var(--spacing-xs);
    text-align: right;
}

/* Chat Mobile Responsive */
@media (max-width: 992px) {
    .chat-container {
        grid-template-columns: 1fr;
        height: auto;
    }
    
    .chat-sidebar {
        display: none;
    }
    
    .chat-sidebar.open {
        display: flex;
        position: fixed;
        top: 70px;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 100;
        border-radius: 0;
        border: none;
    }
    
    .chat-message {
        max-width: 90%;
    }
}

@media (max-width: 480px) {
    .chat-welcome {
        padding: var(--spacing-lg);
    }
    
    .welcome-icon {
        font-size: 3rem;
    }
    
    .suggestion-chip {
        font-size: 0.75rem;
        padding: var(--spacing-xs) var(--spacing-sm);
    }
    
    .chat-input-wrapper textarea {
        padding: var(--spacing-sm);
    }
    
    .chat-send-btn {
        width: 44px;
        height: 44px;
    }
}

/* Scrollbar for chat */
.chat-messages::-webkit-scrollbar,
.chat-sessions-list::-webkit-scrollbar {
    width: 6px;
}

.chat-messages::-webkit-scrollbar-track,
.chat-sessions-list::-webkit-scrollbar-track {
    background: transparent;
}

.chat-messages::-webkit-scrollbar-thumb,
.chat-sessions-list::-webkit-scrollbar-thumb {
    background: var(--border-color);
    border-radius: 3px;
}

.chat-messages::-webkit-scrollbar-thumb:hover,
.chat-sessions-list::-webkit-scrollbar-thumb:hover {
    background: var(--purple-primary);
}
`;

cssContent = cssContent.replace('/* =======================================================', chatStyles + '\n/* =======================================================');
fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\styles.css', cssContent);
console.log('styles.css updated with Chat styles');

// 3. Add Chat JavaScript to script.js
let jsContent = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', 'utf8');

const chatJS = `
// =======================================================
// ADVision AI — Chat IA
// =======================================================

let chatState = {
    currentSessionId: null,
    sessions: [],
    messages: [],
    isLoading: false,
    currentAccountId: null
};

async function loadChatPage() {
    await loadChatAccounts();
    await loadChatSessions();
    setupChatEventListeners();
}

async function loadChatAccounts() {
    const select = document.getElementById('chat-account-selector');
    if (!select) return;
    
    try {
        const response = await fetch(config.apiUrl + '/api/accounts');
        const data = await response.json();
        
        if (data.success && data.accounts.length > 0) {
            select.innerHTML = data.accounts.map(acc => 
                '<option value="' + acc.id + '">' + acc.name + '</option>'
            ).join('');
            
            // Restore last selected account
            const savedAccount = localStorage.getItem('advision_chat_account');
            if (savedAccount && data.accounts.find(a => a.id === savedAccount)) {
                select.value = savedAccount;
            }
            
            chatState.currentAccountId = select.value;
            select.addEventListener('change', onChatAccountChange);
        }
    } catch (e) {
        console.error('Erro ao carregar contas para chat:', e);
    }
}

async function onChatAccountChange(e) {
    chatState.currentAccountId = e.target.value;
    localStorage.setItem('advision_chat_account', chatState.currentAccountId);
    
    // Load sessions for this account
    await loadChatSessions();
}

async function loadChatSessions() {
    const list = document.getElementById('chat-sessions-list');
    if (!list) return;
    
    if (!chatState.currentAccountId) {
        list.innerHTML = '<div class="empty-state" style="padding: var(--spacing-lg);"><div class="empty-state-icon">💬</div><p>Selecione uma conta para ver conversas</p></div>';
        return;
    }
    
    try {
        const response = await fetch(config.apiUrl + '/api/ai/chat/sessions?account_id=' + chatState.currentAccountId);
        const data = await response.json();
        
        if (data.success) {
            chatState.sessions = data.sessions || [];
            renderChatSessions();
        }
    } catch (e) {
        console.error('Erro ao carregar sessões:', e);
    }
}

function renderChatSessions() {
    const list = document.getElementById('chat-sessions-list');
    if (!list) return;
    
    if (chatState.sessions.length === 0) {
        list.innerHTML = '<div class="empty-state" style="padding: var(--spacing-lg);"><div class="empty-state-icon">💬</div><p>Nenhuma conversa iniciada</p><button class="btn-submit" onclick="startNewChat()" style="margin-top: var(--spacing-md); width: 100%;">Iniciar Nova Conversa</button></div>';
        return;
    }
    
    list.innerHTML = chatState.sessions.map(session => '
        <div class="chat-session-item ' + (chatState.currentSessionId === session.id ? 'active' : '') + '" onclick="openChatSession(' + session.id + ')">
            <div class="chat-session-title">' + escapeHtml(session.title) + '</div>
            <div class="chat-session-preview">' + escapeHtml(session.last_message_preview || 'Nova conversa') + '</div>
            <div class="chat-session-meta">
                <span>' + formatDate(session.updated_at) + '</span>
                <button class="btn-delete" onclick="event.stopPropagation(); deleteChatSession(' + session.id + ')" style="padding: 2px 8px; font-size: 0.65rem;">Excluir</button>
            </div>
        </div>
    ').join('');
}

function setupChatEventListeners() {
    // New session button
    const newBtn = document.getElementById('chat-new-session-btn');
    if (newBtn) {
        newBtn.addEventListener('click', startNewChat);
    }
    
    // Send button
    const sendBtn = document.getElementById('chat-send-btn');
    const input = document.getElementById('chat-input');
    
    if (sendBtn && input) {
        sendBtn.addEventListener('click', sendChatMessage);
        
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendChatMessage();
            }
        });
        
        // Auto-resize textarea
        input.addEventListener('input', () => {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 150) + 'px';
        });
    }
    
    // Suggestion chips
    document.querySelectorAll('.suggestion-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const prompt = chip.dataset.prompt;
            if (prompt) {
                if (!chatState.currentSessionId) {
                    startNewChat();
                    // Wait a bit for session to be created
                    setTimeout(() => {
                        document.getElementById('chat-input').value = prompt;
                        sendChatMessage();
                    }, 300);
                } else {
                    document.getElementById('chat-input').value = prompt;
                    sendChatMessage();
                }
            }
        });
    });
}

async function startNewChat() {
    if (!chatState.currentAccountId) {
        showNotification('Selecione uma conta primeiro', 'error');
        return;
    }
    
    try {
        const response = await fetch(config.apiUrl + '/api/ai/chat/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_id: chatState.currentAccountId })
        });
        
        const data = await response.json();
        
        if (data.success) {
            chatState.currentSessionId = data.session.id;
            chatState.messages = [];
            showChatSession();
            await loadChatSessions();
        } else {
            showNotification(data.error || 'Erro ao criar conversa', 'error');
        }
    } catch (e) {
        console.error('Erro ao criar conversa:', e);
        showNotification('Erro de conexão', 'error');
    }
}

async function openChatSession(sessionId) {
    chatState.currentSessionId = sessionId;
    chatState.messages = [];
    showChatSession();
    await loadChatMessages(sessionId);
    renderChatSessions(); // Update active state
}

function showChatSession() {
    const welcome = document.getElementById('chat-welcome');
    const session = document.getElementById('chat-session');
    const messages = document.getElementById('chat-messages');
    
    if (welcome) welcome.style.display = 'none';
    if (session) session.style.display = 'flex';
    if (messages) messages.innerHTML = '';
}

async function loadChatMessages(sessionId) {
    const messagesEl = document.getElementById('chat-messages');
    if (!messagesEl) return;
    
    try {
        const response = await fetch(config.apiUrl + '/api/ai/chat/sessions/' + sessionId + '/messages');
        const data = await response.json();
        
        if (data.success) {
            chatState.messages = data.messages || [];
            renderChatMessages();
        }
    } catch (e) {
        console.error('Erro ao carregar mensagens:', e);
    }
}

function renderChatMessages() {
    const messagesEl = document.getElementById('chat-messages');
    if (!messagesEl) return;
    
    messagesEl.innerHTML = chatState.messages.map(msg => renderChatMessage(msg)).join('');
    scrollChatToBottom();
}

function renderChatMessage(msg) {
    const isUser = msg.role === 'user';
    const time = new Date(msg.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    
    return '
        <div class="chat-message ' + (isUser ? 'user' : 'assistant') + '">
            <div class="chat-message-avatar">' + (isUser ? '👤' : '🤖') + '</div>
            <div class="chat-message-content">
                <div class="chat-message-text">' + escapeHtml(msg.content) + '</div>
                <div class="chat-message-time">' + time + '</div>
            </div>
        </div>
    ';
}

async function sendChatMessage() {
    const input = document.getElementById('chat-input');
    const sendBtn = document.getElementById('chat-send-btn');
    const typing = document.getElementById('chat-typing');
    
    if (!input || !input.value.trim()) return;
    if (chatState.isLoading) return;
    
    const message = input.value.trim();
    input.value = '';
    input.style.height = 'auto';
    
    // Ensure we have a session
    if (!chatState.currentSessionId) {
        await startNewChat();
        if (!chatState.currentSessionId) return;
    }
    
    // Add user message immediately
    const userMsg = { role: 'user', content: message, created_at: new Date().toISOString() };
    chatState.messages.push(userMsg);
    renderChatMessages();
    
    // Show typing indicator
    chatState.isLoading = true;
    sendBtn.disabled = true;
    if (typing) typing.style.display = 'flex';
    
    try {
        const response = await fetch(config.apiUrl + '/api/ai/chat/sessions/' + chatState.currentSessionId + '/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: message })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Add assistant message
            const assistantMsg = { role: 'assistant', content: data.response, created_at: new Date().toISOString() };
            chatState.messages.push(assistantMsg);
            renderChatMessages();
            
            // Update session list
            await loadChatSessions();
        } else {
            showNotification(data.error || 'Erro ao enviar mensagem', 'error');
            // Remove user message on error
            chatState.messages.pop();
            renderChatMessages();
        }
    } catch (e) {
        console.error('Erro ao enviar mensagem:', e);
        showNotification('Erro de conexão', 'error');
        chatState.messages.pop();
        renderChatMessages();
    } finally {
        chatState.isLoading = false;
        sendBtn.disabled = false;
        if (typing) typing.style.display = 'none';
    }
}

async function deleteChatSession(sessionId) {
    if (!confirm('Excluir esta conversa?')) return;
    
    try {
        const response = await fetch(config.apiUrl + '/api/ai/chat/sessions/' + sessionId, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (data.success) {
            if (chatState.currentSessionId === sessionId) {
                chatState.currentSessionId = null;
                chatState.messages = [];
                const welcome = document.getElementById('chat-welcome');
                const session = document.getElementById('chat-session');
                if (welcome) welcome.style.display = 'flex';
                if (session) session.style.display = 'none';
            }
            await loadChatSessions();
            showNotification('Conversa excluída', 'success');
        } else {
            showNotification(data.error || 'Erro ao excluir', 'error');
        }
    } catch (e) {
        console.error('Erro ao excluir sessão:', e);
        showNotification('Erro de conexão', 'error');
    }
}

function scrollChatToBottom() {
    const messagesEl = document.getElementById('chat-messages');
    if (messagesEl) {
        messagesEl.scrollTop = messagesEl.scrollHeight;
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML
        .replace(/\\n/g, '<br>')
        .replace(/\\*\\*(.*?)\\*\\*/g, '<strong>$1</strong>')
        .replace(/\\*(.*?)\\*/g, '<em>$1</em>')
        .replace(/`(.*?)`/g, '<code>$1</code>')
        .replace(/```([\\s\\S]*?)```/g, '<pre><code>$1</code></pre>');
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return 'agora';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'min';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h';
    if (diff < 604800000) return Math.floor(diff / 86400000) + 'd';
    return date.toLocaleDateString('pt-BR');
}

`;

// Insert chat JS before the last closing
jsContent = jsContent.replace('window.deleteCredential = deleteCredential;', chatJS + '\nwindow.deleteCredential = deleteCredential;');

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', jsContent);
console.log('script.js updated with Chat functions');

console.log('Frontend Chat implementation complete!');