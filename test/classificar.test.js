const test = require('node:test');
const assert = require('node:assert');
const { classificar } = require('../src/classificar');
const c = (titulo, impacto = 'eu', bloqueio = 'nao', contorno = 'nao') =>
  classificar({ titulo, descricao: '', impacto, bloqueio, contorno }).prioridade;

test('matriz e contorno', () => {
  assert.equal(c('Dúvida sobre planilha'), 'baixa');
  assert.equal(c('Pedido', 'eu', 'total'), 'alta');
  assert.equal(c('Pedido', 'eu', 'total', 'sim'), 'media');
  assert.equal(c('Pedido', 'empresa', 'total'), 'critica');
});
test('sinais no texto corrigem respostas subestimadas', () => {
  assert.equal(c('O servidor caiu'), 'critica');
  assert.equal(c('Não consigo emitir nota fiscal'), 'alta');
  assert.equal(c('Suspeita de vírus', 'eu', 'nao', 'sim'), 'critica');
});
test('evita falsos positivos', () => {
  assert.equal(c('Atualizar antivírus'), 'baixa');
  assert.equal(c('Aviso na tela, não é vírus'), 'baixa');
});
