# AD Vision — Meta Ads Intelligence Platform

Plataforma SaaS de análise e gestão de tráfego pago Meta Ads com orquestração de 6 agentes IA (NVIDIA Nemotron) para insights automatizados, relatórios executivos e chat contextual.

## 🏗️ Arquitetura (Fase 03 — Estrutura Organizada)

```
advision/
├── .github/workflows/       # CI/CD (Fase 07)
├── backend/                 # API Node.js/Express
│   ├── src/
│   │   ├── app.js           # Express setup + middleware + routes mount
│   │   ├── server.js        # Entry point (listen)
│   │   ├── config/          # Env validation, constants
│   │   ├── database/        # SQLite connection + migrations
│   │   ├── middleware/      # auth, rateLimit, validation, errorHandler, logger
│   │   ├── routes/          # auth, credentials, accounts, campaigns, ads, metrics, nvidia, aiAnalysis, aiReports, chat, webhook
│   │   ├── controllers/     # credential, campaign, metrics, ai, chat
│   │   ├── services/        # credential, metaApi, nvidia, aiOrchestrator, analysisCache, chat
│   │   ├── agents/          # 6 agentes IA (PRESERVADOS INTACTOS)
│   │   └── utils/           # crypto, logger, errors, helpers, constants
│   ├── tests/               # Unit + integration tests
│   ├── package.json
│   └── .env.example
├── frontend/                # SPA Vanilla JS modular
│   ├── src/
│   │   ├── app.js           # Entry: router + store init + auth check
│   │   ├── router.js        # Hash router + route guards
│   │   ├── store/           # Pub/sub store (signals pattern)
│   │   ├── services/        # api, auth, storage (NO secrets)
│   │   ├── hooks/           # useCampaigns, useMetrics, useAIAnalysis, useChat
│   │   ├── components/      # KPICard, CampaignRow, Chart, Modal, Toast, Table, Sidebar, Select, Button, Input, Chip
│   │   ├── pages/           # Dashboard, Campaigns, Analyses, Chat, Reports, Settings
│   │   ├── layouts/         # MainLayout
│   │   ├── utils/           # sanitize, format, dom, date
│   │   └── assets/          # tokens.css, base.css, components.css, layout.css, pages.css, themes.css
│   ├── public/index.html    # Shell mínimo
│   └── package.json
├── database/
│   └── migrations/          # Versionadas (001_initial_schema.js ...)
├── scripts/                 # Utilitários (audit_secrets, check_*, migrate_*)
├── tests/
│   ├── integration/         # Supertest + SQLite :memory:
│   └── e2e/                 # Playwright
├── docs/                    # DESIGN_GUIDELINES, DESIGN_IMPROVEMENTS, SECURITY_INCIDENT
├── package.json             # Root workspace (npm workspaces)
├── .gitignore
├── .env.example
├── PLANEJAMENTO_TECNICO.md
└── advision.db              # SQLite (gitignored)
```

## 🚀 Como executar (Desenvolvimento)

### 1. Instalar dependências (root + workspaces)

```bash
npm install
# ou
npm ci
```

Isso instala `backend/dependencies` + `frontend/dependencies` + `root devDependencies` via npm workspaces.

### 2. Configurar variáveis de ambiente

```bash
cp backend/.env.example backend/.env
# Edite backend/.env com suas chaves reais
```

Variáveis obrigatórias:
- `MASTER_ENCRYPTION_KEY` — 32 bytes base64 (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
- `JWT_SECRET` — 48 bytes base64 (`node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`)
- `META_WEBHOOK_VERIFY_TOKEN` — token fixo para webhook Meta
- `FRONTEND_ORIGIN` — ex: `http://localhost:3000`
- `NVIDIA_COST_PER_MILLION_TOKENS` — ex: `0.90`

### 3. Migrar banco (segurança + schema)

```bash
npm run migrate:security
# ou
npm run migrate:security --workspace=backend
```

Cria tabela `users`, colunas `user_id` nas tabelas de dados, e criptografa secrets legados.

### 4. Iniciar em modo desenvolvimento

```bash
npm run dev
```

Sobe backend (nodemon) na porta 3000 servindo frontend estático.

### 5. Acessar

```
http://localhost:3000
```

Login inicial: **primeiro usuário cadastrado vira admin** (bootstrap).

## 📦 Scripts Principais

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | Dev: backend (nodemon) + frontend (servido pelo backend) |
| `npm start` | Produção: `node backend/src/server.js` |
| `npm run build` | Build (futuro: Vite/esbuild frontend) |
| `npm test` | Unit + Integration (vitest) |
| `npm run test:e2e` | E2E (Playwright) |
| `npm run migrate:security` | Migração users + user_id + crypto legacy |
| `npm run migrate` | Runner de migrações versionadas (Fase 06) |

## 🔐 Segurança (Fase 02 implementada)

- **JWT HS256** — `jsonwebtoken` + `bcryptjs` (pure-JS). Rotas `/api/auth/*` públicas; `/api/*` exigem Bearer token.
- **Criptografia at-rest AES-256-GCM** — tokens Meta + chaves NVIDIA criptografados no SQLite (`enc:v1:` prefix). Auto-encrypt no boot se `MASTER_ENCRYPTION_KEY` presente.
- **Rate limiting** — 100 req/min global `/api`, 10/min `/api/auth`, 30/min `/api/ai`.
- **CORS restrito** — Allowlist `FRONTEND_ORIGIN` + localhost/127.0.0.1 dev.
- **Helmet** — Headers de segurança (CSP off temporário por handlers inline).
- **Webhook token fixo** — `META_WEBHOOK_VERIFY_TOKEN` via env (não `Date.now()`).
- **XSS corrigido** — `escapeHtml` com entidades reais + `DOMPurify` para HTML da IA.
- **JWT em sessionStorage** — **NUNCA localStorage**; wrapper `authFetch` injeta header + redirect 401.

## 🌐 Endpoints Principais

| Endpoint | Método | Auth | Descrição |
|----------|--------|------|-----------|
| `/health` | GET | ❌ | Health check (db, uptime) |
| `/api/auth/register` | POST | ❌* | Registro (1º user = admin) |
| `/api/auth/login` | POST | ❌ | Login → JWT |
| `/api/auth/me` | GET | ✅ | Usuário autenticado |
| `/api/credentials` | GET | ✅ | Listar credenciais Meta (sem tokens) |
| `/api/credentials` | POST | ✅ | Criar credencial Meta |
| `/api/nvidia/credentials` | GET/POST | ✅ | CRUD credenciais NVIDIA |
| `/api/accounts` | GET | ✅ | Contas de anúncios (Meta Graph) |
| `/api/campaigns` | GET | ✅ | Campanhas da conta selecionada |
| `/api/metrics/batch` | GET | ✅ | Métricas em lote (elimina N+1) |
| `/api/ai/analysis` | POST | ✅ | Disparar análise 6 agentes |
| `/api/ai/report/:id` | GET | ✅ | Relatório executivo |
| `/api/ai/chat` | POST | ✅ | Chat contextual com IA |
| `/webhook` | GET | ❌ | Verificação webhook Meta |
| `/webhook/meta-credentials` | POST | ❌ | Recebe credenciais do Meta App |

*Após bootstrap, apenas admin registra novos usuários.

## 🧪 Testes (Fase 07)

```bash
# Unit + Integration (backend + frontend)
npm test

# E2E (Playwright - headless Chromium)
npm run test:e2e
```

Pirâmide alvo:
- **Unit 50+** — utils, validators, formatters, crypto, hooks
- **Integration 20** — routes, services, agents (mock NVIDIA)
- **E2E 5** — login→dashboard→análise→chat→relatório

## 📋 Fases do Plano (Progresso)

| Fase | Status | Descrição |
|------|--------|-----------|
| **01** | ✅ | Repo limpo, secrets rotacionados, git filter-branch, force-push |
| **02** | ✅ | Auth JWT, crypto at-rest, rate limit, CORS, helmet, XSS fix |
| **03** | 🔄 | **EM ANDAMENTO** — Organização arquivos, workspaces, limpeza |
| **04** | ⏳ | Refatoração backend modular (server.js → módulos) |
| **05** | ⏳ | Refatoração frontend modular (script.js → componentes/hooks) |
| **06** | ⏳ | DB migrações versionadas, batch metrics, cache Redis-ready |
| **07** | ⏳ | Testes automatizados, CI/CD, logs estruturados, health/metrics |
| **08** | ⏳ | SaaS multi-tenant: orgs, onboarding, planos, admin, export |

## 📄 Documentação

- `PLANEJAMENTO_TECNICO.md` — Plano técnico completo 8 fases
- `docs/DESIGN_GUIDELINES.md` — Sistema de design (cores, tipografia, componentes)
- `docs/DESIGN_IMPROVEMENTS.md` — Melhorias UX/A11y planejadas
- `docs/SECURITY_INCIDENT_2026-12-05.md` — Incidente secrets + rotação

## ⚠️ Importante

- **NUNCA commite `.env`** — já no `.gitignore`
- **NUNCA commite `advision.db`** — contém secrets (mesmo criptografados)
- **Rotacione credenciais expostas** — Meta tokens e NVIDIA keys antigos devem ser revogados nos respectivos consoles

---

Desenvolvido com foco em segurança, modularidade e escalabilidade SaaS.