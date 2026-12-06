# 🔐 INCIDENTE DE SEGURANÇA — Exposição de Credenciais no Git

**Data:** 2026-12-05
**Severidade:** CRÍTICA
**Status:** Conteúdo removido do histórico local — **ROTAÇÃO DE CREDENCIAIS PENDENTE (ação manual do proprietário)**

---

## 1. O que aconteceu

O arquivo **`advision.db`** (SQLite, ~765 KB) foi commitado no repositório Git desde o commit inicial
(`V_inicial`) e **empurrado para o GitHub** (`https://github.com/juanp7tj/AdVision`).
O banco continha credenciais reais em texto plano.

Também foi commitado `node_modules/` (não sensível, mas inflava o repositório).

## 2. Credenciais expostas (auditoria de 2026-12-05)

### Meta Graph API — tabela `credentials`
| ID no DB | App ID | Account ID | Status no momento da auditoria |
|----------|--------|------------|-------------------------------|
| 15 | 1813101319961279 | act_933790098538114 | token marcado inválido, **mas ainda revogável** |
| 16 | 1813101319961279 | act_1887720661812445 | **token ATIVO e exposto** |

### NVIDIA AI — tabela `nvidia_credentials`
| ID no DB | Chave | Status no momento da auditoria |
|----------|-------|-------------------------------|
| 3 | `nvapi-test-key` | placeholder de teste |
| 4 | `nvapi-real-key-123` | placeholder de teste |
| 5 | `nvapi-A0TG...` (real) | **ATIVA e exposta** — model `nvidia/nemotron-3-ultra-550b-a55b`, org `cefeefad-beda-4830-ad89-7bc3842cf045` |

### Dados de negócio expostos
- 15 execuções de IA com `meta_data_snapshot` (dados reais de campanhas/métricas)
- 9 sessões de chat com histórico de mensagens

> Nota: `app_secret` da Meta era `null` no DB — não houve exposição desse campo.

## 3. Mitigação executada (local)

| # | Ação | Resultado |
|---|------|-----------|
| 1 | Backup do DB antes de qualquer alteração | `advision.db.backup.20261205_213054` (mantido FORA do git) |
| 2 | Auditoria dos secrets no DB | Seção 2 acima |
| 3 | `git filter-branch --index-filter` removendo `advision.db` + `node_modules` de **todo o histórico** | Commits reescritos: `1fd1634 → 2e889f8`, `7a7c102 → aa5f960` |
| 4 | Remoção de `refs/original/*`, expiração de reflogs, `git gc --prune=now --aggressive` | Repo: **13.31 MiB → 1.05 MiB**; `git log --all -- advision.db` vazio |
| 5 | `.gitignore` reforçado (`*.db`, `*.db.backup*`, `.env`, `.env.*`, etc.) | Committado nesta data |
| 6 | `.env.example` criado com placeholders (sem valores reais) | Committado nesta data |

## 4. Ações manuais pendentes (responsabilidade do proprietário)

### 4.1 ROTACIONAR credenciais Meta (obrigatório)
1. Acessar https://developers.facebook.com/apps/ → App **1813101319961279**
2. Revogar/regenerar os access tokens das contas **act_933790098538114** e **act_1887720661812445**
   (mesmo o "inválido", se ainda aceito pela API)
3. Gerar novos tokens com escopos `ads_read`, `ads_management`
4. Atualizar no app (o DB local continua com os tokens antigos até nova configuração)

### 4.2 ROTACIONAR chave NVIDIA (obrigatório)
1. Acessar https://org.ngc.nvidia.com/ (ou console NVIDIA AI)
2. Revogar a chave `nvapi-A0TG...` (org `cefeefad-beda-4830-ad89-7bc3842cf045`)
3. Gerar nova chave e atualizar no app

### 4.3 Purgar histórico no GitHub (necessário force-push)
O repositório remoto **ainda contém o histórico antigo** com `advision.db`. Após autorização:
```
git push --force origin main
```
⚠️ Mesmo após force-push, commits antigos podem permanecer acessíveis no GitHub por SHA
(cache, forks, PRs). Se o repositório é público, considere:
- Contatar GitHub Support para garbage collection (`https://support.github.com/request`)
- Ou arquivar/deletar e recriar o repositório (alternativa mais limpa)

### 4.4 Verificar deploy (Render)
O commit `7a7c102` menciona deploy no Render. Se houver auto-deploy conectado a este repo:
- O force-push disparará redeploy
- Verificar se a aplicação sobe (o DB local não vai ao deploy; chat tables dependem de migration — risco conhecido, corrigido na Fase 02/06)

## 5. Prevenção (implementada / planejada)

- ✅ `.gitignore` cobre `*.db`, backups, `.env`
- ✅ `.env.example` como único template commitado
- 🔜 Fase 02: criptografia AES-256-GCM at-rest para tokens no SQLite
- 🔜 Fase 02: nenhum secret em plaintext no DB (encryption wrappers)
- 🔜 Fase 07: `gitleaks`/`trufflehog` no CI para bloquear commits com secrets
