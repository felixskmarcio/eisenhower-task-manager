# Arquitetura de Software - Task Eagle Eye

## Visão geral

O Task Eagle Eye tem duas partes que conversam por HTTP:

- **Front-end** (`src/`): aplicação React + Vite, com roteamento no navegador.
- **Servidor** (`server/`): API Node + Express com banco PostgreSQL.

O front-end nunca acessa o banco: toda leitura e escrita passa pela API, que identifica o usuário pelo token JWT.

## Front-end (`src/`)

| Pasta | O que tem |
|---|---|
| `main.tsx`, `App.tsx` | Ponto de entrada, provedores (React Query, contextos) e rotas |
| `pages/` | Uma página por rota: `Landing`, `AuthPage` (login), `Introduction`, `Index` (matriz), `ProductivityDashboard`, `TagsPage`, `SettingsPage`, `AdminPage`, `NotFound` |
| `components/` | Componentes da aplicação: `Matrix`, `AddTaskModal`, `EditTaskModal`, `TagManager`, `TagSelector`, `TimerWidget`, `Layout`, guardas de rota (`PrivateRoute`, `PublicRoute`, `AdminRoute`), telas de erro e carregamento |
| `components/ui/` | Componentes base (shadcn/ui sobre Radix UI) |
| `components/landing/fibres/` | Animação WebGL da landing page |
| `components/providers/` | Rolagem suave (`SmoothScrollProvider`) |
| `contexts/` | Estado compartilhado: `AuthContext` (sessão e perfil), `TagContext`, `LoadingContext` |
| `services/` | Acesso à API e ao Google: `apiClient` (fetch com token), `apiAuth` (login, registro, refresh), `taskApi`, `tagApi`, `profileService`, `database`, `authorization`, `googleIdentity`, `googleCalendar`, `NotificationService` |
| `hooks/` | `use-online`, `use-toast`, `use-mobile` |
| `lib/`, `utils/` | Funções auxiliares (cores de tag, datas, classes CSS, registro de erros) |
| `styles/` | CSS global; o tema claro está em `op-light.css` |
| `types/` | Tipos TypeScript (por exemplo, da API do Google) |

## Servidor (`server/`)

| Caminho | O que tem |
|---|---|
| `src/index.ts` | Sobe o servidor, lê a configuração e (opcionalmente) roda as migrações |
| `src/app.ts` | Monta o Express: `helmet`, CORS, limites de requisição, rotas e tratamento de erros |
| `src/config.ts` | Variáveis de ambiente validadas com Zod |
| `src/auth.ts`, `src/passwords.ts` | Tokens JWT, verificação do usuário e hash de senha (scrypt) |
| `src/google.ts` | Verificação do `id_token` do Google |
| `src/routes/` | `auth`, `tasks`, `tags`, `profile`, `admin` |
| `src/repositories/` | Consultas SQL: `tasks`, `tags`, `profiles`, `audit` |
| `src/schemas.ts` | Validação das entradas (Zod) |
| `src/uploads.ts` | Reprocessamento e gravação das fotos de perfil |
| `src/migrate.ts`, `src/migrate-cli.ts` | Aplicação das migrações de `migrations/` |
| `migrations/` | Schema SQL versionado |
| `scripts/dev-pglite.ts` | API de desenvolvimento com Postgres em memória (recusa rodar em produção) |
| `test/` | Testes com Vitest e supertest |

Rotas e regras de cada endpoint: [`server/README.md`](../server/README.md).

## Fluxo de dados

1. A pessoa interage com uma página ou componente.
2. O componente chama uma função de `src/services/`, que envia a requisição à API com o token.
3. A rota do servidor valida a entrada, confere o usuário e chama um repositório.
4. O repositório consulta o PostgreSQL, sempre filtrando pelo usuário do token.
5. A resposta volta pelo mesmo caminho e o React Query atualiza a tela.

## Implantação

A publicação é feita em um VPS com Docker Compose (`deploy/vps/` e `server/Dockerfile`). Veja a seção "Deploy" em [`docs/README.md`](README.md).
