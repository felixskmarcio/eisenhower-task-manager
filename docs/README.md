# Documentação do Task Eagle Eye

Documentação técnica do projeto: arquitetura, autenticação, banco de dados, deploy e testes.

## Índice

- [Arquitetura do sistema](arquitetura.md): estrutura real de `src/` e `server/`.
- [Paleta de cores](paleta-de-cores.md): cores do tema claro.
- [Política de segurança](../SECURITY.md): como reportar vulnerabilidades e o que a API aplica.
- [API e banco de dados](../server/README.md): rotas, autenticação, uploads e deploy do servidor.
- [Como contribuir](../CONTRIBUTING.md)

Nesta página: [Estrutura de pastas](#estrutura-de-pastas) · [Fluxo de dados](#fluxo-de-dados) · [Autenticação](#autenticação) · [Proteção de dados](#proteção-de-dados) · [Google Calendar](#google-calendar) · [Servidor próprio](#servidor-próprio) · [Login com Google](#login-com-google) · [Deploy](#deploy) · [Variáveis de ambiente](#variáveis-de-ambiente) · [Testes](#testes)

## Estrutura de pastas

```
src/                    # Front-end (React + Vite)
├── components/         # Componentes (ui/ = shadcn, landing/, providers/)
├── contexts/           # AuthContext, TagContext, LoadingContext
├── hooks/              # Hooks (use-online, use-toast, use-mobile)
├── lib/                # Utilitários pequenos (logError, tagColor, utils)
├── pages/              # Páginas (Landing, AuthPage, Index, Admin, Settings, ...)
├── services/           # Acesso à API e ao Google (apiClient, apiAuth, taskApi, ...)
├── styles/             # CSS global e do tema claro (op-light.css)
├── types/              # Tipos TypeScript
└── utils/              # Funções auxiliares (datas, classes CSS)

server/                 # API própria (Node + Express + PostgreSQL)
├── src/                # app, rotas, repositórios, auth, config, uploads
├── migrations/         # Migrações SQL versionadas
├── scripts/            # dev-pglite.ts (API de desenvolvimento em memória)
├── test/               # Testes (Vitest)
└── deploy/             # Modelo de nginx para a API

deploy/vps/             # Stack do VPS (Postgres + API + front, via Docker Compose)
docs/                   # Esta documentação
```

## Fluxo de dados

```
Interface (React) → src/services → API (server/) → PostgreSQL
                         ↓
                  Google Calendar (direto do navegador)
```

O front-end nunca fala direto com o banco: tudo passa pela API.

## Autenticação

Provedores: **e-mail e senha** (login próprio) e **Google** (OAuth 2.0 via Google Identity Services).

1. **E-mail e senha**: o front envia para `POST /api/auth/login`; o servidor confere o hash (scrypt) e devolve `accessToken` (15 min) e `refreshToken` (30 dias).
2. **Google**: o front pede um `id_token` ao Google e envia para `POST /api/auth/google`; o servidor verifica a assinatura, acha ou cria o perfil e devolve a mesma sessão.
3. O `accessToken` vai em `Authorization: Bearer` em toda chamada. Quando expira, o front usa o `refreshToken` em `POST /api/auth/refresh`. Cada refresh token vale uma vez só.
4. **Esqueci a senha**: não há envio de e-mail (o servidor não tem SMTP). A tela orienta a pedir a um administrador para redefinir a senha.

A sessão fica no `localStorage` do navegador (chave `api_session`). É um compromisso conhecido: qualquer script da página consegue lê-la.

## Proteção de dados

O que existe no código hoje:

- **Validação** com Zod no servidor (`server/src/schemas.ts`); campos desconhecidos são recusados.
- **Consultas parametrizadas** no PostgreSQL.
- **Senhas** com scrypt (`server/src/passwords.ts`).
- **Limite de requisições** por IP (login e cadastro) e por usuário (escritas).
- **Cabeçalhos de segurança** com `helmet` e CORS por lista de origens.
- **Isolamento por usuário** na aplicação: o servidor identifica o usuário pelo token e filtra tudo por `user_id`. Não há row-level security no banco.
- **Auditoria** no servidor (`audit_logs`): ações de administração e tentativas de acesso a dados de outro usuário.
- **HTTPS** deve ser feito pelo proxy na frente da API (nginx ou Traefik).

O que **não** existe: proteção CSRF dedicada (a API usa token em cabeçalho, não cookie de sessão) e criptografia de dados das tarefas no banco (só as senhas têm hash).

## Google Calendar

1. Crie um projeto no Google Cloud Console e ative a Google Calendar API.
2. Crie um Client ID OAuth para "Web application" e cadastre os domínios autorizados.
3. Use o mesmo Client ID em `VITE_GOOGLE_CLIENT_ID` (front) e `GOOGLE_CLIENT_ID` (servidor).

O token de acesso ao Calendar é pedido e guardado só no navegador (`src/services/googleIdentity.ts`); o servidor nunca o vê.

## Servidor próprio

As tabelas vivem em `server/migrations/*.sql`, aplicadas em ordem por `npm --prefix server run migrate` (ou na subida, com `MIGRATE_ON_START=true`). Cada arquivo roda uma vez, numa transação. Veja o schema completo em `server/migrations/001_init.sql`.

- O PostgreSQL é acessado só pela API.
- As fotos de perfil são reprocessadas e salvas em disco (`UPLOADS_DIR`), não no banco.
- Detalhes das rotas: [`server/README.md`](../server/README.md).

## Login com Google

Sem Firebase. O front usa o Google Identity Services (`src/services/googleIdentity.ts`) em dois fluxos independentes:

- **Login**: pede um `id_token`, enviado a `POST /api/auth/google` (verificação em `server/src/google.ts`).
- **Google Calendar**: pede um `access_token` com escopo de Calendar, usado direto no navegador.

## Deploy

A publicação é feita em um VPS com Docker Compose:

- `deploy/vps/docker-compose.yml`: Postgres, API e front. Só o front publica porta (127.0.0.1:3010); o HTTPS fica por conta do proxy do servidor (Traefik).
- `server/Dockerfile`: imagem da API.
- `server/docker-compose.yml`: alternativa só com Postgres e API (API em 127.0.0.1:3001, atrás do nginx de `server/deploy/nginx-api.conf`).

O `docker-compose.yml` da raiz sobe apenas o Postgres local, para desenvolvimento.

## Variáveis de ambiente

Front-end (`.env`, modelo em `.env.example`):

```env
VITE_API_URL=              # obrigatória: endereço da API
VITE_GOOGLE_CLIENT_ID=     # opcional: login com Google e Calendar
```

Servidor: veja `server/.env.example` (`DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `GOOGLE_CLIENT_ID`, `ALLOW_REGISTRATION`, `UPLOADS_DIR`, etc.).

## Testes

- **API**: `cd server && npm test` (Vitest contra um Postgres em memória, PGlite), em `server/test/`.
- **Interface**: sem testes automatizados no momento; a suíte Playwright antiga está em `_archive/testes/`.
- **CI**: `.github/workflows/ci.yml` roda o build do front-end e os testes do servidor.
- **Qualidade**: `npm run lint` (ESLint) e `npx tsc --noEmit -p tsconfig.app.json`. Não há Prettier configurado.

## Contribuindo para a documentação

Edite os arquivos Markdown, mantenha os links atualizados e abra um pull request. Veja o [`CONTRIBUTING.md`](../CONTRIBUTING.md).

Dúvidas: [issues do projeto](https://github.com/felixskmarcio/eisenhower-task-manager/issues).

*Última atualização: dezembro de 2026.*
