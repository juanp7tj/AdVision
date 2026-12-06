# AD VISION — PLANEJAMENTO TÉCNICO COMPLETO DE MODERNIZAÇÃO (CONTINUAÇÃO)

> **Continuação do documento — Fases 03 (restante) a 08 + Critérios de Conclusão**

---

### 🗂️ FASE 03 — ORGANIZAÇÃO GERAL DOS ARQUIVOS (continuação)

#### Ações da Fase (continuação)

| Ação | Comando/Arquivo | Observação |
|------|-----------------|------------|
| **3.4 Mover scripts úteis** | `mv check_*.js list_tables.js scripts/`, `mv migrate_*.js add_account_id.js database/migrations/` (renumerar) | |
| **3.5 Mover testes** | `mv test_*.js tests/integration/` (renomear para `*.test.js`) | |
| **3.6 Mover documentação** | `mv DESIGN_*.md docs/` | Atualizar referências |
| **3.7 Deletar código morto** | `rm server_update_part*.js add_ai_analysis.js add_ai_button_handler.js add_chat_feature.js add_nvidia_functions.js update_load_settings.js update_default_model.js update_model_v2.js` | Patches one-off já aplicados |
| **3.8 Criar package.json root** | `package.json` com workspaces (`frontend`, `backend`) ou scripts unificados | `npm run dev` sobe ambos |
| **3.9 Atualizar .gitignore** | Raiz + `frontend/.gitignore`, `backend/.gitignore` | Ignorar `dist/`, `node_modules/`, `.env`, `*.db`, `coverage/` |
| **3.10 Criar .env.example completo** | Raiz + `backend/.env.example` | Todas as vars necessárias |
| **3.11 Atualizar README.md** | Nova estrutura, comandos de dev, deploy | |

#### Validação
- [ ] `git status` mostra apenas arquivos organizados nas pastas corretas
- [ ] `npm run dev` (ou equivalente) sobe frontend + backend
- [ ] `server_update_part*.js` e patches one-off **removidos**
- [ ] `advision.db` e `node_modules/` **não trackeados**
- [ ] Estrutura de pastas corresponde à arquitetura alvo
- [ ] Imports/requires funcionam (caminhos relativos ajustados temporariamente)

---

### ⚙️ FASE 04 — REFACTORAÇÃO DO BACKEND (5-7 dias)

#### Objetivo
Dividir `server.js` monolito em módulos coesos, preservando 100% da funcionalidade.

#### Estratégia: Extração Incremental com Feature Flags

```
server.js (2700 linhas)
    │
    ├──► backend/src/app.js                    # Express setup + middleware + routes mount
    ├──► backend/src/server.js                 # Entry point (listen)
    ├──► backend/src/config/index.js           # Env validation, constants
    ├──► backend/src/config/database.js        # SQLite connection + pragmas
    ├──► backend/src/database/connection.js    # Better-sqlite3 wrapper + transaction helper
    ├──► backend/src/database/migrations/      # 001-005 (versionadas)
    ├──► backend/src/middleware/
    │       ├── auth.js                        # JWT verify, requireRole
    │       ├── rateLimit.js                   # express-rate-limit configs
    │       ├── validation.js                  # Zod schemas por rota
    │       ├── errorHandler.js                # Centralizado
    │       └── requestLogger.js               # Pino structured logging
    ├──► backend/src/routes/
    │       ├── auth.js                        # /api/auth/*
    │       ├── credentials.js                 # /api/credentials, /api/nvidia/credentials
    │       ├── accounts.js                    # /api/accounts
    │       ├── campaigns.js                   # /api/campaigns, /api/campaigns/:id/metrics
    │       ├── ads.js                         # /api/ads
    │       ├── metrics.js                     # /api/metrics (batch endpoint novo)
    │       ├── nvidia.js                      # /api/nvidia/*
    │       ├── aiAnalysis.js                  # /api/ai/analysis, /api/ai/analyze
    │       ├── aiReports.js                   # /api/ai/report/*
    │       ├── chat.js                        # /api/ai/chat/*
    │       └── webhook.js                     # /webhook/*
    ├──► backend/src/controllers/
    │       ├── credentialController.js
    │       ├── campaignController.js
    │       ├── metricsController.js
    │       ├── aiController.js
    │       └── chatController.js
    ├──► backend/src/services/
    │       ├── credentialService.js           # CRUD + encrypt/decrypt
    │       ├── metaApiService.js              # Graph API calls + error handling
    │       ├── nvidiaService.js               # Chat completions + models + validation
    │       ├── aiOrchestrator.js              # 6 agentes coordination (preservado)
    │       ├── analysisCacheService.js        # ADVisionAnalysisService (preservado)
    │       └── chatService.js                 # Sessions + messages + context
    ├──► backend/src/agents/                   # 6 AGENTES PRESERVADOS INTACTOS
    │       ├── baseAgent.js                   # Classe base com retry/timeout/cost tracking
    │       ├── metricsAgent.js                # Agente 01
    │       ├── campaignsAgent.js              # Agente 02
    │       ├── trendsAgent.js                 # Agente 03
    │       ├── strategistAgent.js             # Agente 04 (ICE scoring)
    │       ├── auditorAgent.js                # Agente 05
    │       └── writerAgent.js                 # Agente 06
    ├──► backend/src/utils/
    │       ├── crypto.js                      # AES-256-GCM encrypt/decrypt
    │       ├── logger.js                      # Pino wrapper (levels, redaction)
    │       ├── errors.js                      # AppError, ValidationError, AuthError...
    │       ├── helpers.js                     # formatCurrency, hash, etc.
    │       └── constants.js                   # Date presets, model defaults
    └──► backend/tests/                        # Testes unitários/integração por módulo
```

#### Regras de Extração

1. **Um módulo por PR/commit** — testar antes de prosseguir
2. **Preservar assinaturas** — controllers chamam services com mesma interface
3. **Agentes intocados** — só mover arquivos, não refatorar lógica IA ainda
4. **Middleware primeiro** — auth, rateLimit, validation, errorHandler, logger
5. **Config/DB segundo** — base para tudo
6. **Routes/Controllers/Services** — camada por camada
7. **Testes de regressão** — `npm test` após cada extração

#### Novo Endpoint: Batch Metrics (elimina N+1)
```javascript
// GET /api/metrics/batch?campaign_ids=1,2,3&date_preset=last_30d
// Response: { [campaignId]: { spend, impressions, clicks, reach, ctr, cpc, cpm, ... } }
```

#### Validação
- [ ] `backend/src/server.js` inicia sem erros
- [ ] Todos os 27 endpoints respondem igual ao monolito original
- [ ] `npm test` (integração) passa 100%
- [ ] Agentes IA executam e produzem relatórios idênticos
- [ ] Chat contextual funciona
- [ ] Cache de análise (hash + TTL) preservado
- [ ] Logs estruturados (pino) em vez de console.log
- [ ] Erros centralizados via `errorHandler`
- [ ] Validação Zod em todas rotas POST/PUT

---

### 🎨 FASE 05 — REFACTORAÇÃO DO FRONTEND (5-7 dias)

#### Objetivo
Transformar `script.js` monolito em arquitetura modular com state management, componentes reutilizáveis, a11y e performance.

#### Estratégia: Migração Progressiva (Strangler Fig)

```
index.html (shell) → carrega frontend/src/app.js
    │
    ├──► frontend/src/app.js                   # Entry: router + store init + auth check
    ├──► frontend/src/router.js                # Hash router + route guards (auth)
    ├──► frontend/src/store/index.js           # Pub/sub store leve (signals pattern)
    │       ├── campaigns.js                   # State: list, selected, metrics cache
    │       ├── aiAnalysis.js                  # State: current, history, status
    │       ├── chat.js                        # State: sessions, messages, active
    │       └── auth.js                        # State: user, token, permissions
    ├──► frontend/src/services/
    │       ├── api.js                         # Fetch wrapper + interceptors (auth, errors)
    │       ├── auth.js                        # Login, logout, token refresh
    │       └── storage.js                     # LocalStorage wrapper (NO secrets)
    ├──► frontend/src/hooks/                   # Custom hooks (reutilizáveis)
    │       ├── useCampaigns.js                # fetch + cache + loading
    │       ├── useMetrics.js                  # batch fetch + aggregations
    │       ├── useAIAnalysis.js               # poll + status + retry
    │       └── useChat.js                     # sessions + messages + send
    ├──► frontend/src/components/              # Componentes puros (sem lógica de negócio)
    │       ├── KPICard.js                     # Props: label, value, trend, format
    │       ├── CampaignRow.js                 # Props: campaign, onExpand, metrics
    │       ├── Chart.js                       # Props: data, type (bar/doughnut), config
    │       ├── Modal.js                       # Props: open, onClose, title, children (a11y)
    │       ├── Toast.js                       # Props: message, type, duration, aria-live
    │       ├── Table.js                       # Props: columns, rows, sortable, expandable
    │       ├── Sidebar.js                     # Props: items, active, collapsed, onNavigate
    │       ├── Select.js                      # Props: options, value, onChange, label
    │       ├── Button.js                      # Props: variant, loading, disabled, onClick
    │       ├── Input.js                       # Props: type, value, onChange, error, label
    │       └── Chip.js                        # Props: label, onClick, removable
    ├──► frontend/src/pages/                   # Composição de componentes + hooks
    │       ├── Dashboard.js                   # useCampaigns + useMetrics + KPICard + Chart + Table
    │       ├── Campaigns.js                   # Table + filters + pagination
    │       ├── Analyses.js                    # useAIAnalysis + AIAnalysisView
    │       ├── Chat.js                        # useChat + SessionList + MessageList + Composer
    │       ├── Reports.js                     # ReportList + ReportViewer + Export
    │       └── Settings.js                    # CredentialForms + Preferences + SavedList
    ├──► frontend/src/layouts/
    │       └── MainLayout.js                  # Sidebar + Header + Main + ToastContainer
    ├──► frontend/src/utils/
    │       ├── sanitize.js                    # escapeHtml + DOMPurify (XSS fix)
    │       ├── format.js                      # formatCurrency, formatNumber, formatDate
    │       ├── dom.js                         # $, $$, delegate, onReady
    │       └── date.js                        # presets, ranges, formatting
    ├──► frontend/src/assets/
    │       ├── tokens.css                     # :root variables (extraído de styles.css)
    │       ├── base.css                       # Reset, typography, utilities
    │       ├── components.css                 # Component styles (scoped via BEM)
    │       ├── layout.css                     # Grid, sidebar, header, responsive
    │       ├── pages.css                      # Page-specific overrides
    │       └── themes.css                     # Dark/light (futuro)
    └──► frontend/public/index.html            # Shell mínimo (meta, links, div#app)
```

#### Melhorias de UX/A11y Obrigatórias

| Melhoria | Implementação |
|----------|---------------|
| **Skeleton Loading** | Dashboard mostra placeholders animados durante fetch |
| **Batch Metrics** | `useMetrics` chama `GET /api/metrics/batch` (1 request) |
| **ESC fecha Modal** | `Modal` component adiciona `keydown` listener + focus trap |
| **ARIA em Gráficos** | `Chart` renderiza `<svg role="img" aria-label="...">` + `<desc>` |
| **Toast aria-live** | `ToastContainer` com `role="region" aria-live="polite"` |
| **Contraste Corrigido** | `tokens.css`: `--text-muted: #B8B3C8` (4.5:1), `--primary-on-dark: #B3A3FF` |
| **Tabindex em Expansíveis** | `CampaignRow` expansível: `tabindex="0" role="button" aria-expanded` |
| **Focus Trap Modal** | `Modal` prende foco internamente, devolve ao trigger ao fechar |
| **Sem localStorage Secrets** | `storage.js` apenas preferências UI (tema, sidebar, presets) |

#### CSS: Eliminação de Duplicações

| Duplicado | Ação |
|-----------|------|
| 2x `@media 1200px` | Unificar em `layout.css` |
| 2x `@media 480px` | Unificar |
| 2x `.ai-loading-*` | Mover para `components.css` (`.ai-loading`) |
| `.metrics-grid` órfão | Remover |
| `.ai-recommendation*` legacy | Remover (substituído por componentes) |
| 2x `@keyframes spin` | Uma definição em `base.css` |
| Variáveis faltantes | Adicionar `--purple-dark`, `--transition-fast` em `tokens.css` |

#### Validação
- [ ] `npm run dev` carrega SPA sem erros console
- [ ] Todas 6 páginas navegáveis via hash routing
- [ ] Dashboard carrega métricas em <2s (batch endpoint)
- [ ] Skeleton visível durante carregamento
- [ ] ESC fecha modais; Tab navega expansíveis; Enter ativa
- [ ] Toasts anunciados por screen reader
- [ ] Contraste ≥ 4.5:1 em todos textos (axe-core audit)
- [ ] Zero `innerHTML` com dados não sanitizados
- [ ] Zero secrets no localStorage
- [ ] CSS: zero duplicações, zero regras órfãs, zero variáveis indefinidas

---

### 🗄️ FASE 06 — BANCO DE DADOS E DESEMPENHO (3-4 dias)

#### Objetivo
Migrações versionadas, eliminação N+1, cache otimizado, custos configuráveis.

#### Entregáveis

| Componente | Arquivo | Detalhes |
|------------|---------|----------|
| **Migration Runner** | `database/migrate.js` | `better-sqlite3` + tabela `schema_migrations(version, applied_at, checksum)`; roda em ordem; idempotente |
| **Migrações Versionadas** | `backend/src/database/migrations/` | `001_initial_schema.js` (credentials), `002_ai_tables.js`, `003_chat_tables.js`, `004_add_account_id.js`, `005_add_user_id.js`, `006_add_organization_id.js` (prep Fase 08) |
| **Batch Metrics Query** | `backend/src/services/metaApiService.js` | `getCampaignsMetricsBatch(campaignIds, datePreset)` — single query com `IN (...)` + agregação |
| **Batch Ads Query** | `backend/src/services/metaApiService.js` | `getAdsMetricsBatch(campaignIds, datePreset)` |
| **Cache Melhorado** | `backend/src/services/analysisCacheService.js` | Redis-ready (interface), fallback in-memory; TTL configurável; invalidação por `data_hash` |
| **Custos IA Configuráveis** | `backend/src/config/index.js` + `agents/baseAgent.js` | `NVIDIA_COST_PER_MILLION_TOKENS=0.90` via env; lido no `baseAgent` |
| **Índices Otimizados** | Migração `007_performance_indexes.js` | Composite indexes: `(user_id, account_id, date_preset)`, `(execution_id, agent_name)` |
| **Persistência Relatórios** | `backend/src/services/aiOrchestrator.js` | Salvar `report_html`, `report_json`, `executive_summary` em `ai_reports`; versionamento |

#### Validação
- [ ] `npm run migrate` aplica migrações em DB limpo (`:memory:`) sem erros
- [ ] `npm run migrate:rollback 005` reverte corretamente
- [ ] Dashboard com 50 campanhas carrega em <1.5s (antes >10s)
- [ ] Custo IA lido de `process.env` (teste com valor diferente)
- [ ] Cache invalida quando dados mudam (hash diferente)
- [ ] Relatórios salvos com HTML + JSON + summary
- [ ] Queries `EXPLAIN QUERY PLAN` usam índices compostos

---

### 🧪 FASE 07 — TESTES E INFRAESTRUTURA (4-5 dias)

#### Objetivo
Cobertura de testes automatizados, CI/CD, observabilidade, health checks.

#### Pirâmide de Testes

```
                    ┌─────────────┐
                    │   E2E (5)   │  Playwright: login→dashboard→análise→chat→relatório
                   ┌───────────────┐
                  │ Integration 20 │  Supertest + SQLite :memory: — routes, services, agents
                 ┌───────────────────┐
                │     Unit 50+      │   Vitest: utils, validators, formatters, crypto, hooks
               └─────────────────────┘
```

#### Entregáveis

| Categoria | Arquivos/Config | Detalhes |
|-----------|-----------------|----------|
| **Unit Tests** | `backend/tests/unit/`, `frontend/tests/unit/` | `crypto.test.js`, `format.test.js`, `sanitize.test.js`, `validation.test.js`, `hooks.test.js` |
| **Integration Tests** | `backend/tests/integration/` | `auth.test.js`, `credentials.test.js`, `campaigns.test.js`, `metrics.test.js`, `aiAnalysis.test.js`, `chat.test.js`, `agents.test.js` (mock NVIDIA) |
| **E2E Tests** | `tests/e2e/` | `auth.flow.test.ts`, `dashboard.flow.test.ts`, `analysis.flow.test.ts`, `chat.flow.test.ts`, `reports.flow.test.ts` |
| **Test Setup** | `tests/setup.js`, `vitest.config.ts`, `playwright.config.ts` | SQLite `:memory:` per test file; fixtures de usuários/credenciais |
| **CI/CD** | `.github/workflows/ci.yml` | `lint → typecheck → unit → integration → build → e2e → deploy-staging` |
| **Structured Logs** | `backend/src/utils/logger.js` | Pino: `level`, `redact` (tokens), `pretty` em dev, JSON em prod |
| **Health Check** | `backend/src/routes/health.js` | `GET /health` → `{ status: 'ok', db: true, metaApi: true, nvidiaApi: true, version, uptime }` |
| **Monitoring** | `backend/src/middleware/metrics.js` | Prometheus metrics: `http_requests_total`, `http_request_duration_seconds`, `ai_agents_duration_seconds`, `ai_tokens_total` |
| **Dependency Audit** | `package.json` scripts | `npm audit --audit-level=high` no CI; Dependabot configurado |

#### Validação
- [ ] `npm test` roda unit + integration em <60s; coverage ≥ 70% (critical paths 90%)
- [ ] `npm run test:e2e` passa em CI (headless Chromium)
- [ ] CI pipeline verde no GitHub Actions
- [ ] `/health` retorna 200 com checks de dependências
- [ ] Logs em JSON com `trace_id` para correlação
- [ ] Métricas Prometheus expostas em `/metrics`
- [ ] `npm audit` sem vulnerabilidades high/critical

---

### 🚀 FASE 08 — EVOLUÇÃO E PREPARAÇÃO SAAS (Contínuo — MVP em 2-3 semanas)

#### Objetivo
Transformar em plataforma multi-tenant SaaS com onboarding, billing, admin.

#### MVP SaaS Scope (Fase 8.1)

| Feature | Descrição | Esforço |
|---------|-----------|---------|
| **Organizações** | Tabela `organizations`, `organization_members` (user_id, org_id, role) | Médio |
| **Multi-tenant Isolation** | Todos queries filtram por `organization_id`; middleware injeta `req.org` | Médio |
| **Convites/Onboarding** | `POST /api/admin/invite` → email com link → registro guiado (credencial Meta + NVIDIA) | Médio |
| **Planos/Limites** | `plans` table: `max_accounts`, `max_ai_executions_month`, `max_chat_messages`; enforcement middleware | Médio |
| **Consumo IA** | `usage_logs` (org_id, execution_id, tokens, cost_usd, date); dashboard admin | Baixo |
| **Painel Admin** | `/admin`: orgs, usuários, consumo, health, logs | Médio |
| **Exportação PDF/Excel** | `GET /api/ai/report/:id/export?format=pdf|xlsx` — puppeteer + xlsx | Baixo-Médio |
| **Alertas Automáticos** | Regras configuráveis (CTR < X, spend > Y) → webhook/email; `node-cron` scheduler | Médio |

#### Streaming IA (Fase 8.2)
- WebSocket/SSE para progresso dos 6 agentes em tempo real
- `EventSource` no frontend → atualiza UI por agente conforme completa

#### Agentes Personalizáveis (Fase 8.3)
- Prompt templates editáveis no Settings (por org)
- Versionamento de prompts
- A/B testing de prompts

#### Benchmarking Anônimo (Fase 8.4)
- Opt-in: agregação anônima de KPIs por setor/tamanho
- Comparativo "Você vs. Média do Setor" no Dashboard

---

## 7️⃣ CRITÉRIOS DE CONCLUSÃO POR FASE

| Fase | Critério "Done" | Como Verificar |
|------|-----------------|----------------|
| **01** | Repo limpo, secrets rotacionados, `.gitignore` funcional | `git ls-files` sem DB/node_modules; tokens antigos revogados |
| **02** | Auth funcional, secrets criptografados, CORS/rate-limit ativos, XSS corrigido | Pen-test básico: 401 sem token, 429 rate limit, DB ilegível, escapeHtml funciona |
| **03** | Estrutura alvo implementada, código morto removido, dev roda | `npm run dev` sobe; pastas corretas; 0 arquivos soltos na raiz |
| **04** | Backend modular, testes passam, funcionalidade idêntica | `npm test` (integration) 100%; 27 endpoints respondem igual |
| **05** | Frontend modular, a11y, performance, zero XSS | Lighthouse a11y ≥ 95; batch metrics <2s; axe-core 0 violations |
| **06** | Migrações versionadas, N+1 eliminado, custos configuráveis | `npm run migrate` limpo; dashboard 50 campanhas <1.5s; env muda custo |
| **07** | CI/CD verde, coverage ≥70%, health/metrics/logs | GitHub Actions passing; `/health` ok; `/metrics` exposto |
| **08** | MVP SaaS: multi-org, onboarding, planos, admin, export | Demo end-to-end: convite → onboarding → análise → relatório → admin |

---

## 8️⃣ DECISÕES PENDENTES (Precisam de Você)

| Decisão | Opções | Recomendação | Impacto |
|---------|--------|--------------|---------|
| **D1: Auth Strategy** | A) Só credencial Meta como login  B) Email/senha + Meta opcional  C) OAuth (Google/GitHub) + Meta | **A** para MVP (simples, usa credencial já existente) | Define modelo User, login flow |
| **D2: Monorepo vs Polyrepo** | A) Monorepo (pnpm workspaces/turbo)  B) Dois repos (frontend/backend) | **A** — compartilha types, config, deploy atômico | Estrutura Fase 03 |
| **D3: State Management Frontend** | A) Signals (preact/signals)  B) Zustand (CDN)  C) Redux Toolkit  D) Custom pub/sub leve | **A ou D** — zero deps, ~200 linhas, reativo | Arquitetura Fase 05 |
| **D4: CSS Strategy** | A) CSS Modules  B) Tailwind  C) Vanilla CSS + BEM (atual melhorado) | **C** — preserva design system, zero build step | Fase 05 |
| **D5: Deploy Target** | A) Railway/Render (simples)  B) Fly.io (VMs)  C) AWS ECS/Fargate  D) VPS próprio | **A ou B** para começar | CI/CD Fase 07 |
| **D6: MFA** | A) Fase 02  B) Fase 08  C) Nunca | **B** — pós-MVP | Escopo Fase 02 |
| **D7: Real-time IA** | A) SSE (simples)  B) WebSocket (Socket.io)  C) Polling (atual) | **A** — nativo, leve, funciona com CDN | Fase 8.2 |

---

## 9️⃣ PRÓXIMOS PASSOS IMEDIATOS

1. **Você decide**: D1–D7 acima (pode ser rápido: A/A/A/C/A/B/A)
2. **Autoriza Fase 01** — eu executo proteção imediata (backup, auditoria, git clean, rotação guiada)
3. **Você rotaciona tokens** no Meta/NVIDIA (ação manual obrigatória)
4. **Autoriza Fase 02** — implemento auth + crypto + CORS + XSS fix
5. **...e assim por diante**

---

## 📌 RESUMO DE RISCOS CRÍTICOS PARA AÇÃO IMEDIATA

| Risco | Ação Necessária **AGORA** |
|-------|---------------------------|
| **advision.db no Git com secrets reais** | `git filter-branch` ou BFG **antes de qualquer push público**; rotacionar **todas** credenciais |
| **Webhook Meta quebrado** | Corrigir `VERIFY_TOKEN` fixo via env (Fase 02) — senão Meta não entrega eventos |
| **XSS ativo no frontend** | `escapeHtml` quebrado + localStorage tokens = explorável hoje |

---

**Documento versão 1.0 — Pronto para execução faseada**  
*Aguardando sua autorização para iniciar FASE 01.*