const fs = require('fs');
const content = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', 'utf8');
const matches = content.match(/meta\/llama[^'"]+/g);
console.log('All matches:', matches);