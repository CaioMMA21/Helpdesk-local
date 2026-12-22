// Matriz impacto x urgência (ideia do ITIL), reforçada por sinais no texto.
const NIVEIS = ['baixa', 'media', 'alta', 'critica'];
const IMPACTO = { eu: 0, setor: 1, empresa: 2 };
const URGENCIA = { nao: 0, parcial: 1, total: 2 };
const MATRIZ = [ // linha: impacto, coluna: urgência
  [0, 1, 2],
  [1, 2, 2],
  [2, 3, 3],
];
// piso = prioridade mínima; impacto/urgencia = elevam o que foi respondido
const SINAIS = [
  { motivo: 'possível incidente de segurança', piso: 3, seguranca: true,
    re: /\b(ransomware|virus|phishing|invasao|invadid[oa]|hackead[oa]|vazamento de dados|senha vazada|link suspeito|arquivos? (criptografad|sequestrad)[oa]s?)\b/ },
  { motivo: 'servidor ou rede central parada', impacto: 2, urgencia: 2,
    re: /\b(servidor|rede|banco de dados|erp|sistema) (esta )?(fora|caiu|parad[oa])\b/ },
  { motivo: 'afeta a empresa', impacto: 2,
    re: /\b(ninguem (consegue|esta)|todo mundo|empresa (toda|inteira)|todos os (usuarios|setores))\b/ },
  { motivo: 'afeta uma equipe', impacto: 1,
    re: /\b((setor|departamento|equipe) (todo|toda|inteiro|inteira|parad[oa])|varios (usuarios|colegas))\b/ },
  { motivo: 'trabalho bloqueado', urgencia: 2,
    re: /\b(nao (consigo|conseguimos) (trabalhar|acessar|entrar|logar)|nao liga|tela azul|sem (acesso|internet))\b/ },
  { motivo: 'prazo ou operação de negócio', piso: 2,
    re: /\b(folha de pagamento|fechamento (do mes|fiscal|contabil)|nota fiscal|faturamento|cliente (esperando|aguardando))\b/ },
  { motivo: 'desempenho degradado', urgencia: 1,
    re: /\b(lent[oa]|lentidao|travando|intermitente|caindo)\b/ },
];
const NEGACAO = /\b(nao e|nao foi|nao ha|nenhum|sem suspeita de)( um| uma)? $/;
const normalizar = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ');

function classificar({ titulo, descricao, impacto, bloqueio, contorno }) {
  const texto = normalizar(`${titulo}. ${descricao}`);
  let i = IMPACTO[impacto] ?? 0, u = URGENCIA[bloqueio] ?? 0, piso = 0, seguranca = false;
  const motivos = [];
  for (const s of SINAIS) {
    const achou = s.re.exec(texto);
    if (!achou || NEGACAO.test(texto.slice(0, achou.index))) continue;
    i = Math.max(i, s.impacto ?? 0);
    u = Math.max(u, s.urgencia ?? 0);
    piso = Math.max(piso, s.piso ?? 0);
    seguranca ||= !!s.seguranca;
    motivos.push(`${s.motivo} ("${achou[0]}")`);
  }
  let nivel = MATRIZ[i][u];
  if (contorno === 'sim' && !seguranca && nivel > 0) { nivel -= 1; motivos.push('há forma alternativa de trabalhar'); }
  nivel = Math.max(nivel, piso);
  const base = `impacto ${['individual', 'da equipe', 'da empresa'][i]}, urgência ${['baixa', 'média', 'alta'][u]}`;
  return { prioridade: NIVEIS[nivel], motivo: [base, ...motivos].join('; ') };
}
module.exports = { classificar, NIVEIS };
