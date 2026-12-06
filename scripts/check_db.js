const Database = require('better-sqlite3');
const db = new Database('C:\\Users\\juanp\\Documents\\projeto-7\\advision.db');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('Tables:', tables.map(t => t.name));

const nvCreds = db.prepare("SELECT * FROM nvidia_credentials").all();
console.log('NVIDIA Credentials:', nvCreds);

const aiExec = db.prepare("SELECT * FROM ai_executions").all();
console.log('AI Executions:', aiExec);