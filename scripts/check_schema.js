const Database = require('better-sqlite3');
const db = new Database('advision.db');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('Tables:', tables);
for (const t of tables) {
  const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?").get(t.name);
  console.log('\n--- ' + t.name + ' ---');
  console.log(schema.sql);
}