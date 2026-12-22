const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const arquivo = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'helpdesk.db');
fs.mkdirSync(path.dirname(arquivo), { recursive: true });
const db = new DatabaseSync(arquivo);
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

function hashSenha(senha, sal = crypto.randomBytes(16).toString('hex')) {
  return `${sal}:${crypto.scryptSync(senha, sal, 32).toString('hex')}`;
}
function conferirSenha(senha, salvo) {
  const [sal] = salvo.split(':');
  return crypto.timingSafeEqual(Buffer.from(hashSenha(senha, sal)), Buffer.from(salvo));
}
module.exports = { db, arquivo, hashSenha, conferirSenha };
