# Paleta de Cores - Task Eagle Eye

O app tem um **tema único, claro** (decisão de 2026-12-22). Não existe modo escuro nem seletor de tema. As cores abaixo vêm de `src/styles/op-light.css`, que é a fonte de verdade; se algum valor mudar lá, atualize este documento.

Meta de acessibilidade: contraste mínimo WCAG 2.1 AA (4,5:1 para texto normal, 3:1 para texto grande). A verificação de contraste de cada combinação não foi refeita para este documento (não verificado).

## 1. Cor de destaque

Índigo, usado em botões, links, foco e elementos de ação.

| Uso | Valor |
|---|---|
| Destaque (`--industrial-accent`, `--color-accent`) | `#4f46e5` |
| Primária (token `--primary`, HSL) | `243 75% 59%` |
| Anel de foco (`--ring`) | `243 75% 59%` |

## 2. Fundos e bordas

| Elemento | Valor |
|---|---|
| Fundo da página (`--industrial-bg`) | `#f7f8fa` |
| Superfície de cartões (`--industrial-surface`) | `#ffffff` |
| Bordas (`--industrial-border`) | `#e5e7eb` |
| Cabeçalho | `rgba(255, 255, 255, 0.92)` com borda `#e5e7eb` |

## 3. Textos

| Elemento | Valor |
|---|---|
| Texto principal e títulos (`--industrial-text`) | `#0f172a` |
| Texto secundário (`--industrial-text-muted`) | `#556478` |

## 4. Cores dos quadrantes da matriz

| Quadrante | Cor | Fundo | Borda |
|---|---|---|---|
| Fazer (urgente e importante) | `#dc2626` (vermelho) | `#fef2f2` | `rgba(220, 38, 38, 0.22)` |
| Agendar (importante, não urgente) | `#2563eb` (azul) | `#eff6ff` | `rgba(37, 99, 235, 0.22)` |
| Delegar (urgente, não importante) | `#b45309` (âmbar) | `#fffbeb` | `rgba(217, 119, 6, 0.22)` |
| Eliminar (nem urgente nem importante) | `#556478` (cinza) | `#f1f5f9` | `rgba(100, 116, 139, 0.2)` |

## 5. Prioridade no título da tarefa

| Prioridade | Valor |
|---|---|
| Alta (`--color-high-priority`) | `#b91c1c` |
| Média (`--color-medium-priority`) | `#92400e` |
| Baixa (`--color-low-priority`) | `#0f172a` |

## 6. Tokens do shadcn/ui (HSL)

| Token | Valor |
|---|---|
| `--background` | `240 20% 98%` |
| `--foreground` | `222 47% 11%` |
| `--card`, `--popover` | `0 0% 100%` |
| `--secondary`, `--muted` | `220 20% 95%` |
| `--muted-foreground` | `215 19% 38%` |
| `--accent` | `240 20% 95%` |
| `--border`, `--input` | `220 13% 91%` |

## 7. Recomendações de uso

1. Não use só a cor para transmitir informação: combine com ícone ou texto (importante para daltonismo).
2. Use texto escuro sobre fundos claros e mantenha o contraste mínimo AA.
3. Use as mesmas cores para os mesmos tipos de elemento em todo o app.
4. Evite combinar vermelho e verde como único sinal.
5. Ao criar um componente novo, use os tokens (`var(--industrial-*)`, `var(--quadrant-*)`) em vez de valores soltos.

## 8. Observação

Outros arquivos em `src/styles/` (por exemplo `variables.css`, `landing.css`) ainda definem cores do visual escuro antigo e da landing page. O que vale para o app logado e para o login é `op-light.css`. Limpar esses restos é um trabalho à parte (não verificado quais ainda são usados).
