const Database = require('better-sqlite3');
const db = new Database('C:\\Users\\juanp\\Documents\\projeto-7\\advision.db');
const tables = ['nvidia_credentials','ai_executions','agent_results','ai_reports'];
tables.forEach(t => {
  const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?").get(t);
  console.log('===', t, '===');
  console.log(schema?.sql);
  console.log('');
});