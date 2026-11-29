const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', 'utf8');

// Add AI analysis generation function before showNotification
const aiAnalysisFunction = `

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
        const response = await fetch(config.apiUrl + '/api/ai/analyze', {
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
    modal.innerHTML = \`
        <div class="modal" style="max-width: 900px; max-height: 90vh; overflow-y: auto;">
            <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; padding: var(--spacing-lg); border-bottom: 1px solid var(--border-color);">
                <h2 class="modal-title">ADVision AI — Relatório de Inteligência</h2>
                <button class="close-modal" onclick="this.closest('.modal-overlay').remove()">&times;</button>
            </div>
            <div class="modal-body" style="padding: var(--spacing-xl);">
                <div style="margin-bottom: var(--spacing-xl);">
                    <h3 style="color: var(--neon-green); margin-bottom: var(--spacing-sm);">\${report.title || 'Análise de Performance'}</h3>
                    <p style="color: var(--text-secondary);">Período: \${report.period} | Conta: \${report.account_name}</p>
                </div>
                
                <div style="background: var(--card-bg); border: 1px solid var(--border-color); border-radius: var(--radius-lg); padding: var(--spacing-lg); margin-bottom: var(--spacing-lg);">
                    <h4 style="color: var(--neon-green); margin-bottom: var(--spacing-md);">Resumo Executivo</h4>
                    <p style="color: var(--white); line-height: 1.6; white-space: pre-wrap;">\${report.executive_summary || 'Análise em processamento...'}</p>
                </div>
                
                <div id="ai-report-sections">
                    \${renderReportSections(report.sections)}
                </div>
                
                <div style="display: flex; gap: var(--spacing-md); margin-top: var(--spacing-xl); padding-top: var(--spacing-lg); border-top: 1px solid var(--border-color);">
                    <button class="btn-submit" onclick="downloadAIReport('\${executionId}')">
                        <span>📥</span> Baixar Relatório Completo
                    </button>
                    <button class="btn-submit" style="background: transparent; border: 1px solid var(--purple-primary);" onclick="navigateToReports()">
                        Ver em Relatórios
                    </button>
                </div>
            </div>
        </div>
    \`;
    
    document.body.appendChild(modal);
    
    // Add close on overlay click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

function renderReportSections(sections) {
    if (!sections || !Array.isArray(sections)) return '<p style="color: var(--text-secondary);">Nenhuma seção disponível</p>';
    
    return sections.map(section => \`
        <div style="margin-bottom: var(--spacing-lg);">
            <h4 style="color: var(--purple-primary); margin-bottom: var(--spacing-sm); display: flex; align-items: center; gap: var(--spacing-sm);">
                <span>\${section.icon || '📊'}</span>
                \${section.title}
            </h4>
            <div style="background: var(--card-bg); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: var(--spacing-md); color: var(--white); line-height: 1.6; white-space: pre-wrap;">
                \${section.content}
            </div>
            \${section.metrics ? renderMetrics(section.metrics) : ''}
        </div>
    \`).join('');
}

function renderMetrics(metrics) {
    if (!metrics || typeof metrics !== 'object') return '';
    return \`
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--spacing-md); margin-top: var(--spacing-md);">
            \${Object.entries(metrics).map(([key, value]) => \`
                <div style="background: var(--purple-weak); border: 1px solid var(--purple-primary); border-radius: var(--radius-md); padding: var(--spacing-sm); text-align: center;">
                    <div style="font-size: 1.5rem; font-weight: 700; color: var(--neon-green);">\${value}</div>
                    <div style="font-size: 0.75rem; color: var(--text-secondary); text-transform: uppercase;">\${key}</div>
                </div>
            \`).join('')}
        </div>
    \`;
}

async function downloadAIReport(executionId) {
    try {
        const response = await fetch(config.apiUrl + '/api/ai/report/' + executionId + '/download');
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
    navigateTo('reports');
}

`;

content = content.replace('function showNotification(message, type = \'info\')', aiAnalysisFunction + 'function showNotification(message, type = \'info\')');

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', content);
console.log('Done!');