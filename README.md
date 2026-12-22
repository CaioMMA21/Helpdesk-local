# Help Desk local-first

Sistema de chamados self-hosted que roda na rede local, sem depender de internet depois de instalado.

## Arquitetura
```mermaid
flowchart LR
  N[Navegador na LAN] -->|HTTP + token| A[API Express]
  A --> D[(SQLite)]
  A -->|CSV| P[Power BI]
```

## Como executar
Docker: `docker compose up --build`

Local (Node 24+): `npm install && npm run seed && npm start`

Acesse http://localhost:3000. Usuários de exemplo: `admin@empresa.local`, `n1@empresa.local` e `maria@empresa.local` (também `joao`, `ana` e `carlos`), senha `trocar123` (mude com `SEED_PASSWORD` antes do primeiro seed).

## Funcionalidades
- Grupos: Colaborador (vê só os próprios chamados), Suporte N1 (atende e classifica), Suporte N2 (N1 + relatórios), Gestor de TI (vê, classifica e tira relatórios) e Administrador (tudo, inclusive usuários)
- Prioridade automática por impacto, bloqueio e palavras-chave, ajustável pelo suporte
- Perfil com foto e troca de senha
- Fluxo: aberto, em atendimento, resolvido, fechado, com reabertura
- Histórico de auditoria por chamado
- Relatório CSV de SLA
- Senhas com scrypt, sessão de 8 h e limite de tentativas de login

| Prioridade | 1ª resposta | Resolução |
|---|---|---|
| crítica | 15 min | 4 h |
| alta | 1 h | 8 h |
| média | 4 h | 24 h |
| baixa | 8 h | 72 h |

## API
| Método | Rota | Quem |
|---|---|---|
| POST | /api/login | todos |
| GET, POST | /api/chamados | autenticado |
| GET | /api/chamados/:id | dono, N1, admin |
| PATCH | /api/chamados/:id | N1, admin |
| POST | /api/chamados/:id/comentarios | dono, N1, admin |
| GET | /api/relatorios/sla.csv | N1, admin |
| POST | /api/usuarios | admin |

## Power BI
Exporte o CSV e importe em Obter dados > Texto/CSV (delimitador `;`, UTF-8).

## Backup e testes
`npm run backup` (no Docker: `docker compose exec app npm run backup`). Copie o arquivo para outra máquina. `npm test` roda os testes.

## Se a internet cair
O sistema continua atendendo na LAN. Depende da rede local, do servidor e de energia.

## Limitações e próximos passos
- Sem HTTPS: use um proxy reverso antes de expor fora de um ambiente de testes
- SLA em horas corridas, sem calendário comercial
- Regras de classificação fixas no código
