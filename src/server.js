const express = require('express');
const crypto = require('node:crypto');
const path = require('node:path');
const { db, hashSenha, conferirSenha } = require('./db');
const { calcularSla, paraCsv } = require('./sla');

const { GRUPOS, pode } = require('./permissoes');
const { classificar, NIVEIS } = require('./classificar');
const app = express();
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const agora = () => new Date().toISOString();
const texto = (v, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const erro = (res, codigo, msg) => res.status(codigo).json({ erro: msg });
const registrar = (chamado, usuario, acao, detalhe = '') =>
  db.prepare('INSERT INTO historico (chamado_id,usuario_id,acao,detalhe,criado_em) VALUES (?,?,?,?,?)')
    .run(chamado, usuario, acao, detalhe, agora());

const falhas = new Map(); // freio simples contra força bruta
app.post('/api/login', (req, res) => {
  const f = falhas.get(req.ip);
  if (f && f.n >= 5 && Date.now() < f.ate) return erro(res, 429, 'Muitas tentativas. Aguarde 15 minutos.');
  const u = db.prepare('SELECT * FROM usuarios WHERE email = ?').get(texto(req.body.email));
  if (!u || !conferirSenha(String(req.body.senha ?? ''), u.senha)) {
    const n = f && Date.now() < f.ate ? f.n + 1 : 1;
    falhas.set(req.ip, { n, ate: Date.now() + 900000 });
    return erro(res, 401, 'E-mail ou senha inválidos.');
  }
  falhas.delete(req.ip);
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessoes VALUES (?,?,?)').run(sha(token), u.id, Date.now() + 8 * 3600000);
  res.json({ token });
});

app.use('/api', (req, res, next) => {
  const token = (req.get('authorization') || '').replace('Bearer ', '');
  req.usuario = db.prepare(`SELECT u.id,u.nome,u.papel FROM sessoes s JOIN usuarios u ON u.id=s.usuario_id
    WHERE s.token_hash=? AND s.expira_em>?`).get(sha(token), Date.now());
  req.usuario ? next() : erro(res, 401, 'Entre novamente.');
});
const exigir = (p) => (req, res, next) =>
  pode(req.usuario.papel, p) ? next() : erro(res, 403, 'Sem permissão.');

const BASE = `SELECT c.*, s.nome solicitante, t.nome tecnico, k.nome categoria,
  p.resposta_min sla_resposta, p.resolucao_min sla_resolucao
  FROM chamados c JOIN usuarios s ON s.id=c.solicitante_id LEFT JOIN usuarios t ON t.id=c.tecnico_id
  JOIN categorias k ON k.id=c.categoria_id JOIN prioridades p ON p.id=c.prioridade`;
const comSla = (c) => ({ ...c, ...calcularSla(c) });

function buscar(req, res, next) {
  const c = db.prepare(`${BASE} WHERE c.id=?`).get(Number(req.params.id) || 0);
  if (!c || (!pode(req.usuario.papel, 'ver_todos') && c.solicitante_id !== req.usuario.id))
    return erro(res, 404, 'Chamado não encontrado.');
  req.chamado = c;
  next();
}

app.get('/api/categorias', (req, res) => res.json(db.prepare('SELECT * FROM categorias ORDER BY nome').all()));

app.get('/api/chamados', (req, res) => {
  const meu = !pode(req.usuario.papel, 'ver_todos');
  const q = db.prepare(`${BASE} ${meu ? 'WHERE c.solicitante_id=?' : ''} ORDER BY c.id DESC`);
  res.json((meu ? q.all(req.usuario.id) : q.all()).map(comSla));
});

app.post('/api/chamados', (req, res) => {
  const titulo = texto(req.body.titulo, 120), descricao = texto(req.body.descricao);
  const categoria = Number(req.body.categoria_id) || 0, impacto = texto(req.body.impacto), bloqueio = texto(req.body.bloqueio);
  const { prioridade, motivo } = classificar({ titulo, descricao, impacto, bloqueio, contorno: texto(req.body.contorno) });
  if (!titulo || !descricao) return erro(res, 400, 'Informe título e descrição.');
  if (!db.prepare('SELECT 1 FROM categorias WHERE id=?').get(categoria))
    return erro(res, 400, 'Categoria inválida.');
  const id = Number(db.prepare(`INSERT INTO chamados
    (titulo,descricao,solicitante_id,categoria_id,prioridade,criado_em) VALUES (?,?,?,?,?,?)`)
    .run(titulo, descricao, req.usuario.id, categoria, prioridade, agora()).lastInsertRowid);
  registrar(id, req.usuario.id, 'abertura', `prioridade automática ${prioridade} (${motivo})`);
  res.status(201).json({ id });
});

app.get('/api/chamados/:id', buscar, (req, res) => res.json({
  ...comSla(req.chamado),
  historico: db.prepare(`SELECT h.acao,h.detalhe,h.criado_em,u.nome FROM historico h
    JOIN usuarios u ON u.id=h.usuario_id WHERE chamado_id=? ORDER BY h.id`).all(req.chamado.id),
}));

const TRANSICOES = {
  aberto: ['em_atendimento', 'resolvido'], em_atendimento: ['resolvido'],
  resolvido: ['fechado', 'em_atendimento'], fechado: [],
};
app.patch('/api/chamados/:id', exigir('atender'), buscar, (req, res) => {
  const c = req.chamado, status = texto(req.body.status);
  if (!TRANSICOES[c.status].includes(status)) return erro(res, 400, `Não é possível passar de ${c.status} para ${status}.`);
  const resolvido = status === 'em_atendimento' ? null : c.resolvido_em || agora();
  db.prepare('UPDATE chamados SET status=?, tecnico_id=?, respondido_em=?, resolvido_em=? WHERE id=?')
    .run(status, c.tecnico_id || req.usuario.id, c.respondido_em || agora(), resolvido, c.id);
  registrar(c.id, req.usuario.id, 'status', `${c.status} > ${status}`);
  res.json({ ok: true });
});

app.post('/api/chamados/:id/comentarios', buscar, (req, res) => {
  const msg = texto(req.body.texto);
  if (!msg) return erro(res, 400, 'Escreva o comentário.');
  if (req.chamado.status === 'fechado') return erro(res, 400, 'Chamado fechado.');
  if (pode(req.usuario.papel, 'atender'))
    db.prepare('UPDATE chamados SET respondido_em=COALESCE(respondido_em,?) WHERE id=?').run(agora(), req.chamado.id);
  registrar(req.chamado.id, req.usuario.id, 'comentario', msg);
  res.status(201).json({ ok: true });
});

app.get('/api/relatorios/sla.csv', exigir('relatorios'), (req, res) => {
  const linhas = db.prepare(`${BASE} ORDER BY c.id`).all().map(comSla).map(({ descricao, solicitante_id, tecnico_id, categoria_id, ...l }) => l);
  res.type('text/csv').attachment('sla.csv').send(paraCsv(linhas));
});

app.post('/api/usuarios', exigir('usuarios'), (req, res) => {
  const nome = texto(req.body.nome, 80), email = texto(req.body.email, 120), senha = String(req.body.senha ?? '');
  const papel = texto(req.body.papel);
  if (!nome || !email || senha.length < 8 || !Object.hasOwn(GRUPOS, papel))
    return erro(res, 400, 'Dados inválidos (senha com 8 caracteres ou mais).');
  if (db.prepare('SELECT 1 FROM usuarios WHERE email=?').get(email)) return erro(res, 409, 'E-mail já cadastrado.');
  db.prepare('INSERT INTO usuarios (nome,email,senha,papel) VALUES (?,?,?,?)').run(nome, email, hashSenha(senha), papel);
  res.status(201).json({ ok: true });
});

const perfil = (id) => {
  const u = db.prepare('SELECT id,nome,email,papel,foto FROM usuarios WHERE id=?').get(id);
  return { ...u, grupo: GRUPOS[u.papel].nome, permissoes: GRUPOS[u.papel].permissoes };
};
app.get('/api/eu', (req, res) => res.json(perfil(req.usuario.id)));
app.patch('/api/eu', (req, res) => {
  const nome = texto(req.body.nome, 80), foto = String(req.body.foto ?? ''), nova = String(req.body.nova ?? '');
  if (!nome) return erro(res, 400, 'Informe o nome.');
  if (foto && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(foto)) return erro(res, 400, 'Foto inválida.');
  if (nova) {
    const { senha } = db.prepare('SELECT senha FROM usuarios WHERE id=?').get(req.usuario.id);
    if (nova.length < 8 || !conferirSenha(String(req.body.atual ?? ''), senha))
      return erro(res, 400, 'Confira a senha atual. A nova precisa de 8 caracteres.');
    db.prepare('UPDATE usuarios SET senha=? WHERE id=?').run(hashSenha(nova), req.usuario.id);
  }
  db.prepare('UPDATE usuarios SET nome=?, foto=COALESCE(?,foto) WHERE id=?').run(nome, foto || null, req.usuario.id);
  res.json(perfil(req.usuario.id));
});
app.post('/api/sair', (req, res) => {
  db.prepare('DELETE FROM sessoes WHERE token_hash=?').run(sha(req.get('authorization').replace('Bearer ', '')));
  res.json({ ok: true });
});
app.get('/api/grupos', exigir('usuarios'), (req, res) => res.json(GRUPOS));
app.get('/api/usuarios', exigir('usuarios'), (req, res) =>
  res.json(db.prepare('SELECT id,nome,email,papel FROM usuarios ORDER BY nome').all()));
app.patch('/api/usuarios/:id', exigir('usuarios'), (req, res) => {
  const papel = texto(req.body.papel), id = Number(req.params.id) || 0;
  if (!Object.hasOwn(GRUPOS, papel) || id === req.usuario.id) return erro(res, 400, 'Não é possível alterar este grupo.');
  db.prepare('UPDATE usuarios SET papel=? WHERE id=?').run(papel, id);
  res.json({ ok: true });
});
app.patch('/api/chamados/:id/prioridade', exigir('classificar'), buscar, (req, res) => {
  const p = texto(req.body.prioridade);
  if (!NIVEIS.includes(p)) return erro(res, 400, 'Prioridade inválida.');
  db.prepare('UPDATE chamados SET prioridade=? WHERE id=?').run(p, req.chamado.id);
  registrar(req.chamado.id, req.usuario.id, 'prioridade', `${req.chamado.prioridade} > ${p}`);
  res.json({ ok: true });
});

const porta = process.env.PORT || 3000;
app.listen(porta, '0.0.0.0', () => console.log(`Help Desk em http://localhost:${porta}`));
