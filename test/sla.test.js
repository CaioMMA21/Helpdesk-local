const test = require('node:test');
const assert = require('node:assert');
const { calcularSla, paraCsv } = require('../src/sla');

test('marca resposta estourada e resolução dentro do prazo', () => {
  const r = calcularSla({ criado_em: '2026-01-01T10:00:00Z', respondido_em: '2026-01-01T11:30:00Z',
    resolvido_em: '2026-01-01T12:00:00Z', sla_resposta: 60, sla_resolucao: 480 });
  assert.equal(r.resposta_min, 90);
  assert.equal(r.resposta_estourada, true);
  assert.equal(r.resolucao_estourada, false);
});
test('CSV neutraliza fórmulas', () => assert.match(paraCsv([{ a: '=1+1' }]), /"'=1\+1"/));
