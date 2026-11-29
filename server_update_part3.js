const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', 'utf8');

// Add NVIDIA endpoints before Meta Ads Data endpoints
const oldSection = `    }
});

// ============================================
// Endpoints - Real Meta Ads Data
// ============================================`;

const newSection = `    }
});

// ============================================
// Endpoints - NVIDIA AI Credentials
// ============================================

// POST /api/nvidia/credentials - Save NVIDIA API credentials
app.post('/api/nvidia/credentials', async (req, res) => {
    const { api_key, model, name } = req.body;
    
    console.log('NVIDIA Credentials received:', {
        api_key: api_key ? '***' + api_key.slice(-10) : null,
        model,
        name
    });
    
    if (!api_key) {
        return res.status(400).json({ success: false, error: 'API Key NVIDIA é obrigatória' });
    }
    
    // Validate API key with NVIDIA
    const validation = await validateNvidiaApiKey(api_key, model || 'meta/llama-3.1-70b-instruct');
    
    if (!validation.valid) {
        return res.status(400).json({
            success: false,
            error: validation.error,
            details: validation.details
        });
    }
    
    try {
        const cred = addNvidiaCredential({
            api_key,
            model: model || 'meta/llama-3.1-70b-instruct',
            name: name || 'NVIDIA AI Principal'
        });
        
        res.json({
            success: true,
            message: 'Credenciais NVIDIA validadas e salvas com sucesso!',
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

// POST /api/nvidia/validate - Validate NVIDIA API connection
app.post('/api/nvidia/validate', async (req, res) => {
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
        const validation = await validateNvidiaApiKey(nvidiaCred.api_key, nvidiaCred.model);
        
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
});

// GET /api/nvidia/credentials - List NVIDIA credentials (without API keys)
app.get('/api/nvidia/credentials', (req, res) => {
    const credentials = db.prepare('SELECT id, name, model, is_active, created_at FROM nvidia_credentials ORDER BY created_at DESC').all();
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
app.delete('/api/nvidia/credentials/:id', (req, res) => {
    const id = req.params.id;
    const result = db.prepare('DELETE FROM nvidia_credentials WHERE id = ?').run(id);
    
    if (result.changes > 0) {
        res.json({ success: true, message: 'Credencial NVIDIA removida' });
    } else {
        res.status(404).json({ success: false, error: 'Credencial não encontrada' });
    }
});

// ============================================
// Endpoints - Real Meta Ads Data
// ============================================`;

content = content.replace(oldSection, newSection);

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', content);
console.log('Part 3 done!');