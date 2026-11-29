const fs = require('fs');

// Update server.js - change default model to nemotron-3-ultra
let serverContent = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', 'utf8');
serverContent = serverContent.replace(/meta\/llama-3\.3-70b-instruct/g, 'nvidia/nemotron-3-ultra');
fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\server.js', serverContent);
console.log('server.js updated');

// Update index.html - change default model in select
let htmlContent = fs.readFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\index.html', 'utf8');
htmlContent = htmlContent.replace(/meta\/llama-3\.3-70b-instruct/g, 'nvidia/nemotron-3-ultra');
fs.writeFileSync('C:\\Users\\juanp\\Documents\\projeto-7\\index.html', htmlContent);
console.log('index.html updated');

console.log('Done!');