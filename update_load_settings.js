const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', 'utf8');

// Update loadSettings function to also load NVIDIA settings and validate connection
const oldLoadSettings = `    // Load saved settings
    try {
        const token = localStorage.getItem('advision_access_token');
        const appId = localStorage.getItem('advision_app_id');
        const accountId = localStorage.getItem('advision_account_id');
        const credName = localStorage.getItem('advision_cred_name');
        
        if (token) document.getElementById('settings-access-token').value = token;
        if (appId) document.getElementById('settings-app-id').value = appId;
        if (accountId) document.getElementById('settings-account-id').value = accountId;
        if (credName) document.getElementById('settings-cred-name').value = credName;
    } catch (e) {
        console.log('No saved settings');
    }
}`;

const newLoadSettings = `    // Load saved settings
    try {
        const token = localStorage.getItem('advision_access_token');
        const appId = localStorage.getItem('advision_app_id');
        const accountId = localStorage.getItem('advision_account_id');
        const credName = localStorage.getItem('advision_cred_name');
        
        if (token) document.getElementById('settings-access-token').value = token;
        if (appId) document.getElementById('settings-app-id').value = appId;
        if (accountId) document.getElementById('settings-account-id').value = accountId;
        if (credName) document.getElementById('settings-cred-name').value = credName;
    } catch (e) {
        console.log('No saved settings');
    }

    // Load NVIDIA settings
    try {
        const nvidiaModel = localStorage.getItem('advision_nvidia_model');
        const nvidiaName = localStorage.getItem('advision_nvidia_name');
        
        if (nvidiaModel) document.getElementById('settings-nvidia-model').value = nvidiaModel;
        if (nvidiaName) document.getElementById('settings-nvidia-name').value = nvidiaName;
    } catch (e) {
        console.log('No saved NVIDIA settings');
    }

    // Validate NVIDIA connection on settings load
    await validateNvidiaConnection();
}`;

content = content.replace(oldLoadSettings, newLoadSettings);

fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\script.js', content);
console.log('Done!');