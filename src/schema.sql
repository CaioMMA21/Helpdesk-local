PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, email TEXT NOT NULL UNIQUE, senha TEXT NOT NULL,
  papel TEXT NOT NULL CHECK (papel IN ('colaborador','n1','n2','gestor','admin')), foto TEXT);
CREATE TABLE IF NOT EXISTS categorias (id INTEGER PRIMARY KEY, nome TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS prioridades (
  id TEXT PRIMARY KEY, resposta_min INTEGER NOT NULL, resolucao_min INTEGER NOT NULL);
INSERT OR IGNORE INTO prioridades VALUES ('baixa',480,4320),('media',240,1440),('alta',60,480),('critica',15,240);
CREATE TABLE IF NOT EXISTS chamados (
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, descricao TEXT NOT NULL,
  solicitante_id INTEGER NOT NULL REFERENCES usuarios(id),
  tecnico_id INTEGER REFERENCES usuarios(id),
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  prioridade TEXT NOT NULL REFERENCES prioridades(id),
  status TEXT NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','em_atendimento','resolvido','fechado')),
  criado_em TEXT NOT NULL, respondido_em TEXT, resolvido_em TEXT);
CREATE TABLE IF NOT EXISTS historico (
  id INTEGER PRIMARY KEY, chamado_id INTEGER NOT NULL REFERENCES chamados(id),
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  acao TEXT NOT NULL, detalhe TEXT, criado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessoes (
  token_hash TEXT PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id), expira_em INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_chamados_status ON chamados(status);
