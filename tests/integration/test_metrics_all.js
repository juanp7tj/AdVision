const http = require('http');

function request(method, path, data = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Origin': 'http://localhost:3000'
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

async function test() {
    // Get campaigns first
    const r5 = await request('GET', '/api/campaigns?account_id=act_933790098538114');
    const campaigns = r5.data.campaigns || [];
    
    console.log(`=== Testando métricas para ${campaigns.length} campanhas com vários date_preset ===\n`);
    
    const datePresets = ['last_7d', 'last_30d', 'last_90d', 'maximum'];
    
    for (const campaign of campaigns) {
        console.log(`\n--- Campanha: ${campaign.name} (${campaign.id}) ---`);
        console.log(`   Status: ${campaign.status}, Objective: ${campaign.objective}`);
        console.log(`   Período: ${campaign.start_time} a ${campaign.stop_time || 'sem fim'}`);
        
        for (const preset of datePresets) {
            const r = await request('GET', `/api/campaigns/${campaign.id}/metrics?date_preset=${preset}`);
            if (r.status === 200 && r.data.metrics) {
                const m = r.data.metrics;
                console.log(`   ${preset}: ✅ Spend=${m.spend}, Impr=${m.impressions}, Cliques=${m.clicks}, Conv=${m.conversions}`);
            } else {
                console.log(`   ${preset}: ❌ ${r.data.error || 'Sem dados'}`);
            }
        }
    }
    
    // Also check the other account
    console.log('\n\n=== Testando conta Juan Trajano ===');
    const r5b = await request('GET', '/api/campaigns?account_id=act_1887720661812445');
    const campaigns2 = r5b.data.campaigns || [];
    console.log(`Campanhas: ${campaigns2.length}`);
    
    for (const campaign of campaigns2.slice(0, 3)) {
        console.log(`\n--- Campanha: ${campaign.name} (${campaign.id}) ---`);
        const r = await request('GET', `/api/campaigns/${campaign.id}/metrics?date_preset=maximum`);
        if (r.status === 200 && r.data.metrics) {
            const m = r.data.metrics;
            console.log(`   maximum: ✅ Spend=${m.spend}, Impr=${m.impressions}, Cliques=${m.clicks}, Conv=${m.conversions}`);
        } else {
            console.log(`   maximum: ❌ ${r.data.error || 'Sem dados'}`);
        }
    }
}

test().catch(e => {
    console.error('ERRO:', e.message);
    console.error(e.stack);
});