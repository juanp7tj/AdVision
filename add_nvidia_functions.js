const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', 'utf8');

const newFunctions = `

async function saveNvidiaSettings() {
    const apiKey = document.getElementById('settings-nvidia-api-key').value;
    const model = document.getElementById('settings-nvidia-model').value;
    const name = document.getElementById('settings-nvidia-name').value || 'NVIDIA AI Principal';
    
    if (!apiKey) {
        showNotification('API Key NVIDIA é obrigatória', 'error');
        return;
    }
    
    const nvidiaConfig = {
        api_key: apiKey,
        model: model,
        name: name
    };
    
    const btn = document.getElementById('save-nvidia-settings-btn');
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Salvando...';
    
    try {
        const response = await fetch(config.apiUrl + '/api/nvidia/credentials', {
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
        const response = await fetch(config.apiUrl + '/api/nvidia/validate', {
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

`;

// Insert before 'function closeModal()'
content = content.replace('function closeModal()', newFunctions + 'function closeModal()');

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', content);
console.log('Done!');