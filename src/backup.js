const fs = require('node:fs');
const path = require('node:path');
const { db, arquivo } = require('./db');
const pasta = path.join(path.dirname(arquivo), 'backups');
fs.mkdirSync(pasta, { recursive: true });
const destino = path.join(pasta, `helpdesk-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
db.prepare('VACUUM INTO ?').run(destino);
console.log(`Backup salvo em ${destino}`);
