const GRUPOS = {
  colaborador: { nome: 'Colaborador', permissoes: [] },
  n1: { nome: 'Suporte N1', permissoes: ['ver_todos', 'atender', 'classificar'] },
  n2: { nome: 'Suporte N2', permissoes: ['ver_todos', 'atender', 'classificar', 'relatorios'] },
  gestor: { nome: 'Gestor de TI', permissoes: ['ver_todos', 'classificar', 'relatorios'] },
  admin: { nome: 'Administrador', permissoes: ['ver_todos', 'atender', 'classificar', 'relatorios', 'usuarios'] },
};
const pode = (papel, p) => !!GRUPOS[papel]?.permissoes.includes(p);
module.exports = { GRUPOS, pode };
