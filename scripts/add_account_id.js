const Database = require('better-sqlite3');
const db = new Database('C:\\Users\\juanp\\Documents\\projeto-7\\advision.db');
try { 
    db.prepare("ALTER TABLE ai_executions ADD COLUMN account_id TEXT").run(); 
    console.log('Added account_id'); 
} 
catch(e) { 
    console.log(e.message); 
}
const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='ai_executions'").get();
console.log(schema.sql);