const { db, hashSenha } = require('./db');
if (db.prepare('SELECT 1 FROM usuarios').get()) { console.log('Banco já populado.'); process.exit(0); }

const senha = hashSenha(process.env.SEED_PASSWORD || 'trocar123');
const user = db.prepare('INSERT INTO usuarios (nome,email,senha,papel) VALUES (?,?,?,?)');
[['Admin', 'admin', 'admin'], ['Técnico N1', 'n1', 'n1'], ['Maria Souza', 'maria', 'colaborador'], ['João Lima', 'joao', 'colaborador'],
  ['Ana Costa', 'ana', 'n2'], ['Carlos Dias', 'carlos', 'gestor']]
  .forEach(([nome, login, papel]) => user.run(nome, `${login}@empresa.local`, senha, papel));
['Hardware', 'Software', 'Rede', 'Acessos', 'Impressora']
  .forEach((n) => db.prepare('INSERT INTO categorias (nome) VALUES (?)').run(n));

const problemas = [['Notebook não liga', 1], ['Erro ao abrir o ERP', 2], ['Sem acesso à internet', 3],
  ['Redefinir senha', 4], ['Impressora offline', 5]];
const prioridades = ['baixa', 'media', 'alta', 'critica'];
const iso = (ms) => new Date(ms).toISOString();
const ins = db.prepare(`INSERT INTO chamados (titulo,descricao,solicitante_id,tecnico_id,categoria_id,
  prioridade,status,criado_em,respondido_em,resolvido_em) VALUES (?,?,?,?,?,?,?,?,?,?)`);
for (let i = 0; i < 30; i++) {
  const [titulo, cat] = problemas[i % 5];
  const criado = Date.now() - (i + 1) * 9 * 3600000;
  const status = i < 5 ? 'aberto' : i < 9 ? 'em_atendimento' : 'resolvido';
  const resp = status === 'aberto' ? null : iso(criado + (10 + (i * 37) % 200) * 60000);
  const fim = status === 'resolvido' ? iso(criado + (220 + (i * 97) % 300) * 60000) : null;
  const { lastInsertRowid: id } = ins.run(titulo, `${titulo}. Chamado de exemplo.`, i % 2 ? 4 : 3, resp ? 2 : null,
    cat, prioridades[i % 4], status, iso(criado), resp, fim);
  db.prepare("INSERT INTO historico (chamado_id,usuario_id,acao,criado_em) VALUES (?,?,'abertura',?)").run(id, i % 2 ? 4 : 3, iso(criado));
}
console.log('Dados de exemplo criados.');
