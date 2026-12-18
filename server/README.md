# Task Eagle Eye: servidor (API + Postgres)

API em Node/Express com Postgres. Substituiu o Supabase/Firebase por completo (cutover concluído, fase 6 de 6): tarefas, perfis, administração, auditoria, login próprio, fotos em disco e login com Google. A migração dos dados antigos do Supabase foi avaliada e descartada (ver "Fase 5" abaixo) — o servidor começou vazio.

## O que existe

| Rota | Quem | O que faz |
|---|---|---|
| `GET /health` | público | Verifica API e banco |
| `GET/POST /api/tasks` | logado | Lista as suas tarefas / cria |
| `GET/PATCH/DELETE /api/tasks/:id` | logado | Lê, altera, apaga (só as suas; de outro usuário dá 404) |
| `GET/PUT /api/profile` | logado | Lê o seu perfil / cria ou atualiza nome, e-mail, foto |
| `GET /api/admin/users` | ADM | Lista com filtros `role`, `active`, `q`, paginação |
| `PATCH /api/admin/users/:id` | ADM | Muda `role`, `active`, `nome` |

Autenticação: `Authorization: Bearer <jwt>` (HS256, com issuer e audience conferidos). O usuário vem **sempre do token**, nunca do corpo da requisição.

## Rodar e testar

```bash
cd server
npm install
npm test          # 54 testes contra um Postgres real em memória (PGlite); não precisa de Docker
npm run typecheck
npm run build
```

Para subir a API de verdade você precisa de um Postgres. No VPS, use o compose:

```bash
cp .env.example .env     # preencha POSTGRES_PASSWORD, JWT_SECRET e CORS_ORIGINS
docker compose up -d --build
curl http://127.0.0.1:3001/health
```

O compose roda as migrações ao subir (`MIGRATE_ON_START`), não publica a porta do Postgres e expõe a API só em `127.0.0.1:3001`. Coloque o nginx na frente com HTTPS usando `deploy/nginx-api.conf`.

Para testar à mão antes do login existir: `npm run mint-token -- <id-do-usuario>` gera um token de desenvolvimento com o `JWT_SECRET` do seu `.env`.

## Segurança já aplicada

- Consultas 100% parametrizadas; nomes de coluna só de listas fixas.
- Campos desconhecidos são rejeitados (`user_id`, `id`, `role` não passam pelo corpo).
- Token HS256 com issuer/audience; expirado, sem `sub` ou assinado com outro segredo dá 401.
- Papel de administrador lido do banco a cada chamada; usuário desativado perde o acesso mesmo com token válido; administrador não consegue se rebaixar ou desativar.
- Limite de requisições por IP e, nas escritas, por usuário.
- `helmet`, CORS com lista de origens (recusa `*` em produção), corpo limitado a 1 MB, erros internos sem detalhes para o cliente.
- Trilha de auditoria em `audit_logs` (inclusive tentativas de acesso a tarefa alheia), sem gravar a foto.

## Decisões e pontos em aberto

> Notas da fase 1, escritas quando o plano ainda era importar os dados do Supabase/Firebase. Essa importação foi descartada (fase 5) — as justificativas abaixo valem como histórico da decisão de schema, não como estado atual dos dados (o servidor começou vazio).

- **IDs de usuário são `text`**, não `uuid`: na época da decisão, conviviam usuários do Firebase e do Supabase nos dados de origem.
- **Sem chave estrangeira** `tasks.user_id → profiles.id` por enquanto (o Supabase não tinha), para a importação não falhar. Entra depois da limpeza.
- **`quadrant` aceita 0 a 4** no schema da API, de propósito lenient: o front usava 0–3 na Matrix e 1–4 em `services/utils.ts` (removido na fase 6), uma divergência que colidia os quadrantes 0 e 1 no caminho antigo pré-API. Corrigido no front antes do cutover (ver "Fase 5" acima) — o range 0-4 do schema fica como está, sem necessidade de apertar para 0-3.
- **Colunas `start_date` e `due_date`**: o Supabase só tinha `due_date`; o front usa `start_date`. Mantive as duas.
- **Restrições de domínio** (urgência 1–10 etc.) ficam na API, não no banco, para a importação dos dados antigos nunca falhar por um valor fora do padrão.
- **Foto de perfil**: upload de arquivo de verdade desde a fase 4 (ver seção própria abaixo) — `profiles.foto_url` guarda só o caminho do arquivo em disco, nunca uma data URL.
- O `docker-compose.yml` da raiz do projeto cita `docs/database-schema.sql`, que não existe; este esquema vive em `server/migrations/`.
- O `Dockerfile` e o `docker-compose.yml` **não foram executados** (o Docker não estava rodando na máquina de desenvolvimento). Os testes e o build TypeScript foram.

## Fase 2: front-end ligado à API

`VITE_API_URL` agora é obrigatória: desde o cutover do Supabase/Firebase a API própria é o único backend, sem fallback. O token de sessão vem do login próprio (fase 3) ou do Google OAuth (fase 6), não mais de `localStorage.api_token` manual (que seguia disponível só como atalho de desenvolvimento).

Teste de ponta a ponta (sobe a API em memória na 3198 e o Vite na 5198, e encerra os dois):

```
npx playwright test -c playwright.api.config.ts
```

Cobre: hidratação a partir do servidor, criar (mesmo id no card e no servidor), concluir e excluir.
Limites: só Chromium; tempo gasto (`time_spent`), edição e tags ainda sem teste de ponta a ponta;
criar/excluir usuário e trocar e-mail/senha ficam para a fase 3.

## Fase 3: login próprio (lado do servidor)

Rotas públicas em `/api/auth` (limite de 30 requisições por 15 min por IP):

| Rota | O que faz |
|------|-----------|
| `POST /register` `{email, password, nome?}` | cria conta (sempre `USER` ativo). Desligue com `ALLOW_REGISTRATION=false` |
| `POST /login` `{email, password}` | devolve `accessToken` (15 min) + `refreshToken` (30 dias) |
| `POST /refresh` `{refreshToken}` | rotaciona o refresh token; reuso de um token já gasto encerra todas as sessões |
| `POST /logout` `{refreshToken}` | invalida o refresh token |
| `POST /password` (com Bearer) `{currentPassword, newPassword}` | troca a senha e encerra as outras sessões |

Senhas: scrypt (N=2^15). Hashes bcrypt importados do Supabase são aceitos e regravados em scrypt no primeiro login correto. Login com e-mail inexistente gasta o mesmo tempo de um existente.

Ainda falta (fase 3, parte 2): ligar a tela de login do front-end a estas rotas, recuperação de senha por e-mail (precisa de SMTP), Google OAuth e criar/excluir usuário pelo painel admin.

## Fase 3, parte 2: admin cria e exclui usuário

Novas rotas em `/api/admin` (atrás de `requireAdmin`, igual às demais):

| Rota | O que faz |
|------|-----------|
| `POST /users` `{email, password, nome, role?}` | cria perfil + credencial de uma vez, sem passar pela tela pública de cadastro |
| `DELETE /users/:id` | apaga perfil, credencial e sessões ativas. **Não apaga as tarefas** do usuário (sem FK de propósito, ver `migrations/001_init.sql`): ficam órfãs, não perdidas. Admin não pode excluir a própria conta |

`scripts/dev-pglite.ts` ganhou `POST /dev/promote-admin {userId}`, só para testes de ponta a ponta do painel (promove um perfil a ADM direto no banco em memória). Não existe, e não deve existir, na API real.

**Bug corrigido no caminho:** `src/components/AdminRoute.tsx` tinha uma corrida de estado — ao re-executar seu efeito (quando `user` chegava depois de `profile`), ele herdava `checking = false` da execução anterior e podia redirecionar para `/dashboard` antes da checagem assíncrona de admin terminar, mesmo para quem era ADM de verdade. Agora o efeito reseta `checking` para `true` a cada execução.

## Fase 4: foto de perfil como arquivo

A foto deixou de ser uma data URL em base64 dentro do JSON e virou um upload de verdade.

| Rota | O que faz |
|------|-----------|
| `POST /api/profile/photo` (multipart, campo `photo`) | recebe a imagem, reprocessa com `sharp` (decodifica de verdade — recusa o que não for imagem —, aplica a orientação EXIF, corta/redimensiona para 512×512, converte para webp e descarta os metadados originais) e salva em `UPLOADS_DIR/photos/<uuid>.webp`. Apaga o arquivo anterior, se houver |
| `DELETE /api/profile/photo` | remove a foto do perfil e o arquivo do disco |

A pasta `UPLOADS_DIR` (padrão `./uploads`, configurável) é servida publicamente em `/uploads`, sem autenticação — como a maioria dos apps trata avatar. O nome do arquivo é um UUID aleatório, então não dá para listar fotos nem adivinhar a de outra pessoa a partir do id dela; ainda assim, é uma foto pública enquanto a URL existir, diferente de antes (que exigia um `GET /api/profile` autenticado). Se isso for um problema para o seu caso de uso, me avise antes de usar em produção.

`PUT /api/profile` não aceita mais `foto_url` como string — só `null`, para remover. Trocar a foto é sempre pelo `POST /photo` acima.

Limite: 5 MB no arquivo enviado (antes do reprocessamento); o nginx (`deploy/nginx-api.conf`) tem `client_max_body_size 6m` para cobrir isso.

**Em produção (Docker):** a pasta de uploads é um volume nomeado (`uploads`, ver `docker-compose.yml`), para sobreviver a um rebuild/redeploy do container. Fora do Docker, aponte `UPLOADS_DIR` para um caminho que você faz backup — é a única parte da API que guarda dado fora do Postgres.

Front-end: `src/services/profileService.ts` tem `uploadProfilePhoto(file)`; `AuthContext` expõe `uploadPhoto(file)`. Como o `foto_url` do servidor é um caminho relativo à API (ex.: `/uploads/photos/x.webp`), e não ao front-end, use `resolveApiUrl()` de `apiClient.ts` para montar a URL absoluta antes de botar num `<img src>`.

## Fase 5: migração do Supabase — descartada

Decidido não importar os dados antigos do Supabase — o servidor novo começou vazio, sem usuários/tarefas migrados. Contas foram recriadas no sistema novo. A ferramenta de migração que chegou a ser construída e testada foi removida do repositório (não há mais `server/src/migration/`, `scripts/migrate-from-supabase.ts` nem o script `migrate:supabase`).

Nota histórica: ao construir essa ferramenta, foi encontrado um bug real no caminho antigo (pré-API) de gravação de tarefas no Supabase — `sanitizeTaskData` (em `src/services/utils.ts`, já removido na fase 6) colapsava os quadrantes 0 e 1 no mesmo valor gravado, por isso a correção em `src/services/utils.ts`/`src/services/database.ts` antes de decidir sobre a migração (ver histórico do repositório). Como a migração nunca rodou contra dados reais, isso não afeta o servidor novo.

## Fase 6: cutover — Supabase e Firebase removidos

A API própria é o único backend; não há mais fallback. O que mudou no front-end:

- **Removido**: `src/integrations/supabase/`, `src/lib/supabase.ts`, `src/services/auth.ts` (Firebase), `src/utils/firebase.ts`, pasta `supabase/` na raiz, dependências `@supabase/supabase-js` e `firebase`.
- **`VITE_API_URL` agora é obrigatória** (sem ela o app não tem backend).
- **Login com Google sem Firebase**: `src/services/googleIdentity.ts` usa Google Identity Services direto. Login manda um `id_token` para `POST /api/auth/google` (ver `src/google.ts` e `src/routes/auth.ts`, migração `003_google_oauth.sql`); a sincronização com o Google Calendar usa um `access_token` OAuth separado, pedido e guardado só no navegador (o servidor nunca vê esse token).
- **Nova variável no servidor**: `GOOGLE_CLIENT_ID` (mesmo valor do `VITE_GOOGLE_CLIENT_ID` do front) — sem ela, `POST /api/auth/google` responde 501.
- **Testes**: `tests/isolated/` passou a fingir uma sessão da API própria (localStorage `api_session`) em vez de uma sessão falsa do Supabase.
