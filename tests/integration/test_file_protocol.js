const http = require('http');

function request(method, path, data = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            }
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: JSON.parse(body), headers: res.headers });
                } catch (e) {
                    resolve({ status: res.statusCode, data: body, headers: res.headers });
                }
            });
        });

        req.on('error', reject);
        if (data) req.write(JSON.stringify(data));
        req.end();
    });
}

// Simular o que acontece quando window.location.origin é 'null' (file:// protocol)
// O fetch tentaria ir para 'null/api/accounts' o que falharia
async function test() {
    console.log('=== SIMULANDO file:// protocol (window.location.origin = null) ===\n');
    
    // Se o frontend usar window.location.origin quando é 'null'
    // A URL ficaria: 'null/api/accounts' - isso causaria erro de rede
    
    console.log('Se window.location.origin = null:');
    console.log('  fetch("null/api/accounts") -> TypeError: Failed to fetch');
    console.log('  fetch("null/webhook/meta-credentials") -> TypeError: Failed to fetch');
    console.log('');
    
    console.log('Se window.location.origin = "file://":');
    console.log('  fetch("file:///api/accounts") -> Network error (CORS)');
    console.log('');
    
    // Verificar se o servidor serve corretamente o index.html
    console.log('=== VERIFICAR SERVIDOR ===');
    const r = await request('GET', '/');
    console.log('GET / - Status:', r.status);
    console.log('Content-Type:', r.headers['content-type']);
    console.log('HTML size:', (r.data?.length || 0), 'chars');
    
    // Verificar se script.js é servido
    const r2 = await request('GET', '/script.js');
    console.log('\nGET /script.js - Status:', r2.status);
    console.log('Content-Type:', r2.headers['content-type']);
    console.log('JS size:', (r2.data?.length || 0), 'chars');
    
    // Verificar se o script.js contém a config.apiUrl
    if (typeof r2.data === 'string') {
        console.log('Contains "apiUrl":', r2.data.includes('apiUrl'));
        console.log('Contains "window.location.origin":', r2.data.includes('window.location.origin'));
    }
}

test().catch(e => {
    console.error('ERRO:', e.message);
    console.error(e.stack);
});