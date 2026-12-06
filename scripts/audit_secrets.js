const Database = require('better-sqlite3');
const db = new Database('advision.db', { readonly: true });

console.log('=== CREDENCIAIS META ===');
const creds = db.prepare("SELECT id, app_id, account_id, substr(access_token, 1, 20) as token_preview, substr(app_secret, 1, 10) as secret_preview, is_valid FROM credentials").all();
console.table(creds);

console.log('\n=== CREDENCIAIS NVIDIA ===');
const nvidia = db.prepare("SELECT id, substr(api_key, 1, 20) as key_preview, model, api_id, is_active FROM nvidia_credentials").all();
console.table(nvidia);

console.log('\n=== SCHEMA ai_executions ===');
console.log(db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='ai_executions'").get().sql);

console.log('\n=== EXECUÇÕES IA ===');
const execs = db.prepare("SELECT * FROM ai_executions ORDER BY id DESC LIMIT 10").all();
console.table(execs);

console.log('\n=== SESSÕES CHAT ===');
const chats = db.prepare("SELECT * FROM chat_sessions ORDER BY id DESC LIMIT 10").all();
console.table(chats);

db.close();