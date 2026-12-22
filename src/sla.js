// SLA em minutos corridos (24x7).
const minutos = (de, ate) => Math.floor((new Date(ate) - new Date(de)) / 60000);

function calcularSla(c, agora = new Date().toISOString()) {
  const resposta = minutos(c.criado_em, c.respondido_em || c.resolvido_em || agora);
  const resolucao = minutos(c.criado_em, c.resolvido_em || agora);
  return {
    resposta_min: resposta, resposta_estourada: resposta > c.sla_resposta,
    resolucao_min: resolucao, resolucao_estourada: resolucao > c.sla_resolucao,
  };
}

function paraCsv(linhas) {
  if (!linhas.length) return '';
  const celula = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // evita injeção de fórmula no Excel
    return `"${s.replaceAll('"', '""')}"`;
  };
  const cab = Object.keys(linhas[0]);
  return '\uFEFF' + [cab, ...linhas.map((l) => cab.map((k) => l[k]))]
    .map((l) => l.map(celula).join(';')).join('\r\n');
}
module.exports = { calcularSla, paraCsv };
