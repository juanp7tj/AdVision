const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', 'utf8');

// Add AI analysis button handler in setupModal after saveNvidiaSettingsBtn
const oldSetupModalEnd = `    // Handle save NVIDIA settings button
    if (saveNvidiaSettingsBtn) {
        saveNvidiaSettingsBtn.addEventListener('click', saveNvidiaSettings);
    }
}`;

const newSetupModalEnd = `    // Handle save NVIDIA settings button
    if (saveNvidiaSettingsBtn) {
        saveNvidiaSettingsBtn.addEventListener('click', saveNvidiaSettings);
    }
    
    // Handle AI analysis button
    const aiAnalysisBtn = document.getElementById('generate-ai-analysis-btn');
    if (aiAnalysisBtn) {
        aiAnalysisBtn.addEventListener('click', generateAIAnalysis);
    }
}`;

content = content.replace(oldSetupModalEnd, newSetupModalEnd);

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', content);
console.log('Done!');