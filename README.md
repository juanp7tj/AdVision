# Meta Ads Info Hub

Site profissional para receber credenciais do Meta App e exibir informações das campanhas com interface moderna e responsiva.

## 🎨 Design System

Este projeto utiliza um sistema de design moderno com:

- **Paleta de cores personalizada**: Roxo (#4400FF), Verde limão (#96CC00) e Branco claro (#C8CCD1)
- **Tipografia refinada**: Space Grotesk para headers, Inter para body
- **Layout responsivo**: Mobile-first com breakpoints otimizados
- **Animações suaves**: Transições de 0.3s com easing customizado
- **Componentes com estilo**: Cards, modals e botões com efeitos de hover

> 💡 Consulte o arquivo `DESIGN_GUIDELINES.md` para detalhes completos sobre a paleta de cores, tipografia e padrões de design.

## Estrutura

```
projeto-7/
├── index.html              # Página principal
├── styles.css              # Sistema de design CSS
├── script.js               # Lógica JavaScript
├── server.js               # Backend Node.js
├── package.json            # Dependências
├── DESIGN_GUIDELINES.md    # Diretrizes de design
└── icone_alta_resolucao.png  # Ícone do site
```

## Como usar

### 1. Instalar dependências

```bash
npm install
```

### 2. Iniciar o servidor

```bash
npm start
# ou
node server.js
```

### 3. Acessar no navegador

Abra `http://localhost:3000`

## Arquitetura do Design

### Componentes Principais

1. **Header** - Título com gradiente e subtítulo informativo
2. **Cards de Recebimento** - Seção inicial com features destacadas
3. **Dashboard de Métricas** - Cards de KPIs (Impressões, Cliques, Gasto, CTR)
4. **Tabela de Análise de Custos** - Análise detalhada por campanha
5. **Modal de Credenciais** - Formulário responsivo para inserção

### Sistema de Cores

| Variável | Hex | Uso |
|----------|-----|-----|
| `--color-primary` | #4400FF | Botões, gradientes, acentos |
| `--color-accent` | #96CC00 | Valores positivos, highlights |
| `--color-text` | #C8CCD1 | Texto principal |
| `--color-bg` | #0f0f1a | Background escuro |

### Animações

- **Fade in up**: Elementos aparecem com suavidade
- **Hover effects**: Cards e botões com transformações sutis
- **Modal transitions**: Fade e scale para abertura/fechamento
- **Staggered animations**: Elementos aparecem em sequência

## Fluxo do Meta App

O Meta App envia credenciais para o endpoint:
```
POST http://localhost:3000/webhook/meta-credentials
```

### Formato esperado:

```json
{
    "access_token": "seu_access_token_aqui",
    "app_id": "123456789",
    "campaign_id": "987654321",
    "account_id": "111222333"
}
```

## Configuração do Meta App

1. No Meta Developer, configure o webhook
2. Endpoint: `http://seu-dominio.com/webhook/meta-credentials`
3. Eventos: `app_installed`, `token_refreshed`
4. Verify Token: `meta_webhook_verify_token_`

## Endpoints disponíveis

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `/webhook/meta-credentials` | POST | Receber credenciais do Meta App |
| `/api/credentials` | GET | Listar credenciais recebidas |
| `/api/validate-meta-credentials` | POST | Validar access token |

## Melhorias de UX Implementadas

✅ **Feedback visual instantâneo** com toast notifications
✅ **Loading states** com spinner animado
✅ **Keyboard navigation** (ESC para fechar modal)
✅ **Click outside** para fechar modais
✅ **Estados de erro** claros e amigáveis
✅ **Formatação automática** de números e moedas

## Responsividade

- **Mobile** (< 768px): Layout single column, botões grandes
- **Tablet** (768px - 1024px): Cards em 2 colunas
- **Desktop** (> 1024px): Layout completo com 4 cards de métrica

## Personalização

Para alterar as cores, modifique as variáveis CSS em `:root`:

```css
:root {
  --color-primary: #4400FF;
  --color-accent: #96CC00;
  --color-text: #C8CCD1;
  --color-bg: #0f0f1a;
}
```

## Credenciais armazenadas

Visível na seção "Credenciais Recebidas" da página principal.

---

Desenvolvido com ❤️ para integração com Meta Ads API