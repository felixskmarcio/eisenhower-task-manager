# 📚 Documentação do Task Eagle Eye

Bem-vindo à documentação técnica do Task Eagle Eye! Aqui você encontrará informações detalhadas sobre a arquitetura, segurança e funcionamento interno do projeto.

## 📋 Índice

### 🏗️ Arquitetura e Design
- [**Arquitetura do Sistema**](arquitetura.md) - Visão geral da arquitetura em camadas
- [**Estrutura de Pastas**](#estrutura-de-pastas) - Organização do código
- [**Fluxo de Dados**](#fluxo-de-dados) - Como os dados fluem pela aplicação

### 🛡️ Segurança
- [**Política de Segurança**](SECURITY.md) - Implementações e práticas de segurança
- [**Autenticação**](#autenticação) - Sistema de autenticação e autorização
- [**Proteção de Dados**](#proteção-de-dados) - Como protegemos os dados dos usuários

### 🔌 APIs e Integrações
- [**Google Calendar API**](#google-calendar-api) - Integração com Google Calendar
- [**Notion API**](#notion-api) - Importação de tarefas do Notion
- [**Servidor próprio**](#servidor-próprio) - API e banco de dados (pasta `server/`)
- [**Login com Google**](#login-com-google) - OAuth sem Firebase

### 🚀 Deploy e Infraestrutura
- [**Guia de Deploy**](#guia-de-deploy) - Como fazer deploy da aplicação
- [**Variáveis de Ambiente**](#variáveis-de-ambiente) - Configurações necessárias
- [**Docker**](#docker) - Containerização da aplicação

### 🧪 Testes e Qualidade
- [**Estratégia de Testes**](#estratégia-de-testes) - Como testamos a aplicação
- [**Linting e Formatação**](#linting-e-formatação) - Padrões de código
- [**Performance**](#performance) - Otimizações implementadas

## 🏗️ Estrutura de Pastas

```
src/
├── components/          # Componentes React reutilizáveis
│   ├── ui/             # Componentes base (shadcn/ui)
│   ├── forms/          # Formulários específicos
│   └── layout/         # Componentes de layout
├── pages/              # Páginas da aplicação
├── hooks/              # Custom hooks React
├── services/           # Serviços e APIs
│   ├── apiAuth.ts      # Sessão (login/registro/refresh) contra o servidor próprio
│   ├── googleIdentity.ts # Login e acesso ao Calendar via Google Identity Services
│   └── database.ts    # CRUD de tarefas (via servidor próprio)
├── utils/              # Utilitários e helpers
├── types/              # Definições TypeScript
└── styles/             # Estilos globais

server/                 # API própria (Node + Express + PostgreSQL)
├── src/                # Rotas, auth, schemas, uploads
├── migrations/         # Migrações SQL versionadas
└── README.md           # Documentação das fases de migração e do servidor

docs/
├── README.md           # Este arquivo
├── arquitetura.md      # Documentação da arquitetura
├── SECURITY.md         # Documentação de segurança
└── api/               # Documentação das APIs
```

## 🔄 Fluxo de Dados

### 1. Autenticação
```
Usuário → servidor próprio (e-mail/senha OU Google OAuth) → JWT (access + refresh)
```

### 2. Gerenciamento de Tarefas
```
Interface → React State → API própria (server/) → PostgreSQL
                ↓
        Google Calendar (sync)
```

### 3. Importação do Notion
```
Notion API → Parser → Validação → API própria → PostgreSQL
```

## 🔐 Autenticação

### Provedores Suportados
- **Email/Senha** - login próprio, com JWT (access token curto + refresh token rotativo)
- **Google** - OAuth 2.0 via Google Identity Services (sem Firebase)

### Fluxo de Autenticação
1. **E-mail/senha**: o front manda e-mail+senha para `POST /api/auth/login`; o servidor confere o hash (scrypt) e devolve `accessToken`+`refreshToken`.
2. **Google**: o front pede um `id_token` ao Google (Google Identity Services) e manda para `POST /api/auth/google`; o servidor verifica a assinatura do token, acha ou cria o perfil, e devolve a mesma sessão JWT.
3. O `accessToken` vai em `Authorization: Bearer` em toda chamada à API; quando expira, o front usa o `refreshToken` em `POST /api/auth/refresh` para renovar (rotação: cada refresh token vale uma vez).

## 🛡️ Proteção de Dados

### Sanitização
- **DOMPurify** - Sanitização de HTML
- **Zod** - Validação de schemas (front-end e servidor)
- **Rate Limiting** - Proteção contra abuso (por IP no login, por usuário nas escritas)

### Criptografia
- **HTTPS** obrigatório em produção
- **Tokens JWT** para sessões (access curto + refresh rotativo, revogado por hash no banco)
- **Senhas com scrypt** (`server/src/passwords.ts`)
- **Autorização na aplicação**: o servidor identifica o usuário pelo token e filtra tudo por `user_id` nas queries; sem row-level security do banco (isso é Postgres próprio, não Supabase)

## 🔌 Google Calendar API

### Configuração
1. Criar projeto no Google Cloud Console
2. Ativar Google Calendar API
3. Configurar OAuth 2.0
4. Adicionar domínios autorizados

### Funcionalidades
- **Sincronização bidirecional** de tarefas
- **Criação automática** de eventos
- **Atualização em tempo real**
- **Resolução de conflitos**

## 📝 Notion API

### Configuração
1. Criar integração no Notion
2. Obter token de acesso
3. Compartilhar páginas com a integração

### Funcionalidades
- **Importação de páginas** como tarefas
- **Mapeamento de propriedades**
- **Preservação de formatação**
- **Importação em lote**

## 🗄️ Servidor próprio

### Configuração do Banco
As tabelas vivem em `server/migrations/*.sql`, aplicadas em ordem por `npm --prefix server run migrate`. Trecho simplificado de `tasks` (ver `server/migrations/001_init.sql` para o schema completo):
```sql
CREATE TABLE tasks (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      text        NOT NULL,
  title        text        NOT NULL,
  urgency      smallint,
  importance   smallint,
  quadrant     smallint,
  completed    boolean     NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);
```

### Funcionalidades
- **PostgreSQL** como banco principal, acessado só pela API (`server/`) — o front-end nunca conecta direto no banco
- **Isolamento por usuário** aplicado em cada query da API (filtra por `user_id` do token), não por row-level security do Postgres
- **Migrações versionadas** (`server/migrations/`, cada arquivo roda uma vez, numa transação)
- **Fotos de perfil** reprocessadas e salvas em disco (`server/src/uploads.ts`), não no banco

## 🔑 Login com Google

Sem Firebase: o front-end usa a biblioteca **Google Identity Services** (`src/services/googleIdentity.ts`) direto do Google, em dois fluxos independentes:
- **Login** (`signInWithGooglePrompt`): pede um `id_token`, que vai para `POST /api/auth/google` no servidor próprio, que verifica a assinatura (`server/src/google.ts`, via `google-auth-library`) e abre uma sessão JWT igual à do login por senha.
- **Google Calendar** (`requestCalendarAccessToken`): pede um `access_token` OAuth com escopo de Calendar, usado direto no navegador contra a API do Google — o servidor nunca vê esse token.

## 🚀 Guia de Deploy

### Vercel (Recomendado)
1. Conectar repositório GitHub
2. Configurar variáveis de ambiente
3. Deploy automático a cada push

### Netlify
1. Conectar repositório
2. Configurar build command: `npm run build`
3. Configurar publish directory: `dist`

### Docker
```bash
# Build
docker build -t task-eagle-eye .

# Run
docker run -p 3000:80 task-eagle-eye
```

## 🔧 Variáveis de Ambiente

### Obrigatórias
```env
# Servidor próprio (pasta server/)
VITE_API_URL=
```

### Opcionais
```env
# Login com Google e Google Calendar (mesmo Client ID das duas coisas)
VITE_GOOGLE_CLIENT_ID=

# Notion
VITE_NOTION_CLIENT_ID=
VITE_NOTION_CLIENT_SECRET=
```

Veja `server/.env.example` para as variáveis do lado do servidor (`DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, etc.).

## 🧪 Estratégia de Testes

### Tipos de Teste
- **Unit Tests** - Jest + React Testing Library
- **Integration Tests** - Cypress
- **E2E Tests** - Playwright
- **Visual Tests** - Chromatic (Storybook)

### Cobertura
- **Componentes** - 90%+
- **Hooks** - 95%+
- **Utilities** - 100%
- **Services** - 85%+

## 📊 Performance

### Otimizações
- **Code Splitting** - Lazy loading de rotas
- **Tree Shaking** - Remoção de código não usado
- **Bundle Analysis** - Análise de tamanho
- **Image Optimization** - Compressão automática
- **Caching** - Service Worker + Cache API

### Métricas
- **First Contentful Paint** < 1.5s
- **Largest Contentful Paint** < 2.5s
- **Cumulative Layout Shift** < 0.1
- **First Input Delay** < 100ms

## 🤝 Contribuindo para a Documentação

Para contribuir com a documentação:

1. **Fork** o repositório
2. **Crie** uma branch: `git checkout -b docs/nova-documentacao`
3. **Edite** os arquivos Markdown
4. **Commit**: `git commit -m 'docs: Add nova documentação'`
5. **Push**: `git push origin docs/nova-documentacao`
6. **Abra** um Pull Request

### Padrões de Documentação
- Use **Markdown** para formatação
- Inclua **exemplos de código** quando relevante
- Mantenha **links atualizados**
- Use **emojis** para melhor legibilidade
- Siga a **estrutura existente**

---

## 📞 Suporte

Para dúvidas sobre a documentação:
- **Issues**: [GitHub Issues](https://github.com/SEU_USERNAME/eisenhower-task-manager/issues)
- **Discussions**: [GitHub Discussions](https://github.com/SEU_USERNAME/eisenhower-task-manager/discussions)

---

<div align="center">
  <p><strong>Documentação mantida pela comunidade</strong> 📚</p>
  <p>Última atualização: Dezembro 2026</p>
</div>