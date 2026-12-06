# Meta Ads Info Hub - Diretrizes de Design

## Visão Geral
Design profissional e moderno focado em dados de anúncios do Meta, com estética tecnológica e interface limpa.

## Paleta de Cores

### Cores Principais
- **Roxo Principal (#4400FF)**: Cor da marca, botões primários, gradientes
- **Verde Limão Neon (#96CC00)**: Destaque, acentos positivos, valor
- **Branco Claro (#C8CCD1)**: Texto secundário, bordas sutis, hover states

### Cores Derivadas
- **Fundo Escuro (#0f0f1a)**: Background principal
- **Fundo de Cards (#151525)**: Cards e seções
- **Gradiente Digital**: linear-gradient(135deg, #4400FF 0%, #96CC00 100%)

## Tipografia

### Fontes Sugeridas
**Display/Headers**: `Space Grotesk` ou `Rajdhani` - tecnologia futurista
**Body**: `Inter` ou `Roboto` - legibilidade ótima
**Monospace (dados)**: `JetBrains Mono` ou `Fira Code` - para números

### Hiptaxia
- **h1**: 2.8rem - Título principal com gradiente
- **h2**: 1.9rem - Seções principais
- **h3**: 1.35rem - Subseções
- **Corpo**: 1rem - Texto padrão
- **Dados**: 0.85rem - Informações de métricas

## Layout e Grid

### Estrutura Principal
```
┌─────────────────────────────────────────┐
│  Header (centralizado, espaçamento alto)│
├─────────────────────────────────────────┤
│  Cards de Recebimento (2 colunas)       │
├─────────────────────────────────────────┤
│  Seção Oculta: Dashboard                │
│  ├─ Seletor de Conta (centrado)         │
│  ├─ Métricas (4 cards em grid)          │
│  ├─ Campanhas (lista com hover)         │
│  └─ Análise de Custos (tabela)          │
├─────────────────────────────────────────┤
│  Como Funciona (3 passos em linha)      │
├─────────────────────────────────────────┤
│  CTA (botão grande, centralizado)       │
└─────────────────────────────────────────┘
```

### Espaçamento
- **Container**: max-width 1200px, padding 32px desktop / 20px mobile
- **Cards**: margin-bottom 32px, padding 40px desktop / 28px mobile
- **Gap entre items**: 24px (desktop), 16px (mobile)

## Animações e Interações

### Micro-interações Recomendadas
- **Cards**: translateY(-4px) no hover com sombra
- **Botões**: Pulse sutil na idle, scale(1.05) no hover
- **Loading**: Spinner com gradiente roxo-verde

### Transições
- **Default**: 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)
- **Cards**: 0.3s ease-out
- **Modais**: 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)

## Componentes Específicos

### Dashboard Metrics Cards
- Ícone ilustrativo para cada métrica
- Valor destacado em fonte grande
- Label menor com cor secundária
- Fundo com gradiente sutil

### Tabela de Custos
- Linhas com hover colorido
- Colores por eficiência:
  - Excelente: Verde (#96CC00)
  - Bom: Amarelo (#ffc107)
  - A revisar: Vermelho (#ff4444)

### Seletor de Conta
- Dropdown com fundo semi-transparente
- Indicador visual de conta selecionada
- Badge com flag moeda

## Responsividade

### Breakpoints
- **Mobile**: < 768px (1 coluna, elementos empilhados)
- **Tablet**: 768px - 1024px (2 colunas, cards ajustados)
- **Desktop**: > 1024px (3-4 colunas, layout completo)

### Mobile-First
- Touch targets: mínimo 48px
- Fontes: aumento de 1.2x em mobile
- Navegação: sticky header ou tab bar

## Acessibilidade

### Contrastes
- Texto principal: > 4.5:1
- Texto secundário: > 3:1
- Botões: > 3:1

### Focus States
- outline: 2px solid #4400FF
- box-shadow: 0 0 0 3px rgba(68, 0, 255, 0.3)

## Animações de Carregamento

### Efeitos Sugeridos
1. **Fade in** para cards (stagger 100ms)
2. **Slide up** para títulos
3. **Pulse** para botão de conexão
4. **Skeleton** para carregamento de dados

## Implementação CSS

### Variables Recomendadas
```css
:root {
  --color-primary: #4400FF;
  --color-accent: #96CC00;
  --color-text: #C8CCD1;
  --color-bg: #0f0f1a;
  --color-card-bg: rgba(255,255,255,0.05);
  --radius-lg: 16px;
  --radius-md: 12px;
  --radius-sm: 8px;
  --shadow-card: 0 8px 32px rgba(0,0,0,0.3);
  --shadow-hover: 0 15px 40px rgba(68,0,255,0.25);
}
```

## Melhorias de UX

### Feedback Visual
- [ ] Indicador de carregamento nas chamadas API
- [ ] Toasts para sucesso/erro
- [ ] Estados de empty data com ícones
- [ ] Tooltips para métricas complexas

### Navegação
- [ ] Sticky header no scroll
- [ ] Back to top button
- [ ] Smooth scroll para seções
- [ ] Breadcrumb no dashboard

### Dados
- [ ] Formatação de números com unidades
- [ ] Comparação com dados anteriores
- [ ] Gráficos de tendência (opcional)
- [ ] Exportação CSV das métricas