# Task Eagle Eye: servidor (API + Postgres)

API em Node/Express com PostgreSQL. É o único backend do app: tarefas, tags, perfis, administração, auditoria, login próprio, fotos em disco e login com Google. O Supabase e o Firebase foram removidos; o servidor começou vazio, sem importar dados antigos.

## O que existe

| Rota | Quem | O que faz |
|---|---|---|
| `GET /health` | público | Verifica API e banco |
| `GET/POST /api/tasks` | logado | Lista as suas tarefas / cria |
| `GET/PATCH/DELETE /api/tasks/:id` | logado | Lê, altera, apaga (só as suas; de outro usuário dá 404) |
| `GET /api/tags` | logado | Lista as suas tags e diz se a conta já foi iniciada |
| `POST /api/tags/init` | logado | Grava a lista inicial, só na primeira vez |
| `PUT/DELETE /api/tags/:id` | logado | Cria ou altera / apaga uma tag sua (até 200) |
| `GET/PUT /api/profile` | logado | Lê o seu perfil / cria ou atualiza o nome (o e-mail não se troca por aqui) |
| `POST /api/profile/photo` | logado | Envia a foto de perfil (para remover, use `PUT /api/profile` com `foto_url: null`) |
| `GET /api/admin/users` | ADM | Lista com filtros `role`, `active`, `q` e paginação |
| `POST /api/admin/users` | ADM | Cria perfil e credencial de uma vez |
| `PATCH /api/admin/users/:id` | ADM | Muda `role`, `active`, `nome` |
| `POST /api/admin/users/:id/password` | ADM | Redefine a senha (corpo `{ password }`) e encerra as sessões da pessoa |
| `DELETE /api/admin/users/:id` | ADM | Apaga perfil, credencial e sessões. As tarefas ficam órfãs, não são apagadas. Não dá para excluir a própria conta |

Autenticação: `Authorization: Bearer <jwt>` (HS256, com issuer e audience conferidos). O usuário vem **sempre do token**, nunca do corpo da requisição.

## Login e sessão

Rotas públicas em `/api/auth` (limite de 30 requisições por 15 minutos por IP):

| Rota | O que faz |
|---|---|
| `POST /register` `{email, password, nome?}` | Cria conta (sempre `USER`, ativa). Desligue com `ALLOW_REGISTRATION=false` |
| `POST /login` `{email, password}` | Devolve `accessToken` (15 min) e `refreshToken` (30 dias) |
| `POST /google` `{idToken}` | Login com Google; precisa de `GOOGLE_CLIENT_ID`, senão responde 501 |
| `POST /refresh` `{refreshToken}` | Rotaciona o refresh token; reusar um já gasto encerra todas as sessões |
| `POST /logout` `{refreshToken}` | Invalida o refresh token |
| `POST /password` (com Bearer) `{currentPassword, newPassword}` | Troca a senha e encerra as outras sessões |

Senhas: scrypt (N=2^15). Hashes bcrypt antigos ainda são aceitos e regravados em scrypt no primeiro login correto. Login com e-mail inexistente gasta o mesmo tempo de um existente.

**Esqueci a senha:** não há recuperação por e-mail (o servidor não tem SMTP). O front orienta a pedir a um administrador, que redefine a senha pelo botão de chave na tela de Admin (`POST /api/admin/users/:id/password`).

## Rodar e testar

```bash
cd server
npm install
npm test            # Vitest contra um Postgres real em memória (PGlite); não precisa de Docker
npm run typecheck
npm run build
```

### Desenvolvimento

`npm run dev:memory` sobe a API em `http://127.0.0.1:3199` com Postgres em memória (nada persiste). O script `scripts/dev-pglite.ts` recusa rodar com `NODE_ENV=production` e tem rotas só de desenvolvimento (`/dev/token`, `/dev/promote-admin`) que não existem na API real. Para usar um Postgres de verdade, copie `.env.example` para `.env`, preencha `DATABASE_URL` e `JWT_SECRET` e rode `npm run migrate` e `npm run dev`.

### Produção (VPS)

Duas opções, ambas com Docker Compose:

- `deploy/vps/docker-compose.yml` (na raiz do repositório): Postgres, API e front. É a stack usada no VPS.
- `server/docker-compose.yml`: só Postgres e API.

```bash
cp .env.example .env     # preencha POSTGRES_PASSWORD, JWT_SECRET e CORS_ORIGINS
docker compose up -d --build
curl http://127.0.0.1:3001/health
```

O compose roda as migrações ao subir (`MIGRATE_ON_START`), não publica a porta do Postgres e expõe a API só em `127.0.0.1:3001`. Coloque o nginx na frente com HTTPS usando `deploy/nginx-api.conf`. O `docker-compose.yml` da raiz do repositório sobe apenas um Postgres local para desenvolvimento.

Os arquivos Docker não foram executados nesta revisão de documentação (não verificado); os testes e o build TypeScript são cobertos pela CI.

## Fotos de perfil

`POST /api/profile/photo` (multipart, campo `photo`) recebe a imagem, reprocessa com `sharp` (recusa o que não for imagem, aplica a orientação EXIF, corta para 512×512, converte para webp e descarta os metadados) e salva em `UPLOADS_DIR/photos/<uuid>.webp`, apagando a foto anterior. Limite de 5 MB antes do reprocessamento; o nginx de exemplo usa `client_max_body_size 6m`.

A pasta `UPLOADS_DIR` (padrão `./uploads`) é servida publicamente em `/uploads`, sem autenticação. O nome é um UUID aleatório, então não dá para listar nem adivinhar fotos, mas a foto é pública enquanto a URL existir. `PUT /api/profile` não aceita `foto_url` como texto, só `null` para remover.

No Docker, `uploads` é um volume nomeado e sobrevive a redeploy. Fora do Docker, aponte `UPLOADS_DIR` para um caminho com backup: é a única parte que guarda dado fora do Postgres. No front, use `resolveApiUrl()` (`src/services/apiClient.ts`) para montar a URL absoluta da foto.

## Segurança aplicada

- Consultas 100% parametrizadas; nomes de coluna só de listas fixas.
- Campos desconhecidos são rejeitados (`user_id`, `id`, `role` não passam pelo corpo).
- Token com issuer/audience; expirado, sem `sub` ou assinado com outro segredo dá 401.
- Papel de administrador lido do banco a cada chamada; usuário desativado perde o acesso mesmo com token válido; administrador não consegue se rebaixar ou desativar.
- Limite de requisições por IP e, nas escritas, por usuário.
- `helmet`, CORS com lista de origens (recusa `*` em produção), corpo limitado, erros internos sem detalhes para o cliente.
- Trilha de auditoria em `audit_logs` (inclusive tentativas de acesso a tarefa alheia), sem gravar a foto.

Veja também a [política de segurança](../SECURITY.md).

## Decisões de schema

- **IDs de usuário são `text`**, não `uuid`: o servidor aceita ids de origens diferentes.
- **Sem chave estrangeira** `tasks.user_id → profiles.id`: por isso excluir um usuário deixa as tarefas órfãs em vez de apagá-las.
- **`quadrant` aceita 0 a 4** na API, de propósito permissivo (o front usa 0 a 3).
- **Colunas `start_date` e `due_date`** nas tarefas.
- **Restrições de domínio** (urgência de 1 a 10 etc.) ficam na API, não no banco.
- O schema vive em `migrations/` (`001_init`, `002_auth`, `003_google_oauth`, `004_tags`).
