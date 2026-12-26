# Task Eagle Eye

<div align="center">
  <img src=".github/PrintScreens/dashboard.png" alt="Task Eagle Eye - Dashboard" width="800" />

  <p><strong>Gerencie suas tarefas com a precisão de uma águia</strong></p>

  <p>Um gerenciador de tarefas baseado na Matriz de Eisenhower, para decidir o que fazer agora, agendar, delegar ou eliminar.</p>

  <p>
    <a href="#funcionalidades">Funcionalidades</a> •
    <a href="#tecnologias">Tecnologias</a> •
    <a href="#como-rodar">Como rodar</a> •
    <a href="#testes-e-verificações">Testes</a> •
    <a href="#contribuição">Contribuição</a> •
    <a href="#licença">Licença</a>
  </p>
</div>

## Visão geral

Task Eagle Eye organiza suas tarefas em quatro quadrantes, conforme a **urgência** e a **importância** de cada uma.

| | **Urgente** | **Não urgente** |
|---|---|---|
| **Importante** | **Faça agora**: crises, emergências | **Agende**: planejamento, prevenção |
| **Não importante** | **Delegue**: interrupções, algumas ligações | **Elimine**: distrações, atividades desnecessárias |

## Funcionalidades

- Matriz de Eisenhower interativa, com arrastar e soltar.
- Criação e edição de tarefas com descrição, prazo, urgência e importância.
- Tags para categorizar as tarefas.
- Temporizador de foco (Pomodoro) e registro do tempo gasto.
- Painel de produtividade com gráficos.
- Sincronização com o Google Calendar.
- Login com e-mail e senha, ou com a conta Google.
- Perfil com nome, foto e troca de senha.
- Painel de administração (só para administradores): criar, editar, ativar/desativar e excluir usuários.
- Tema claro único, pensado para leitura (contraste mínimo WCAG AA).

Se você esquecer a senha, peça a um administrador para redefini-la (não há recuperação por e-mail).

## Tecnologias

- **Front-end**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI).
- **Servidor** (pasta `server/`): Node.js, Express e PostgreSQL.
- **Autenticação**: login próprio (e-mail e senha, tokens JWT) e Google OAuth.
- **Integração**: Google Calendar.
- **Testes**: Vitest + supertest no servidor (`server/test/`).
- **Qualidade**: ESLint e verificação de tipos com `tsc`.
- **Publicação**: VPS com Docker Compose (`deploy/vps/` e `server/Dockerfile`).

## Como rodar

Pré-requisito: Node.js 20 ou superior e npm.

```sh
# 1. Clone o repositório
git clone https://github.com/felixskmarcio/eisenhower-task-manager.git
cd eisenhower-task-manager

# 2. Instale as dependências do front-end e do servidor
npm install
npm --prefix server install

# 3. Crie o arquivo de configuração do front-end
cp .env.example .env     # VITE_API_URL já aponta para http://127.0.0.1:3199

# 4. Em um terminal, suba a API de desenvolvimento (Postgres em memória, nada é salvo)
npm --prefix server run dev:memory

# 5. Em outro terminal, suba o front-end (porta 5000)
npm run dev
```

Para usar um Postgres de verdade, veja [`server/README.md`](server/README.md). Para o passo a passo completo de configuração (Google, variáveis de ambiente), veja [`CONTRIBUTING.md`](CONTRIBUTING.md) e [`docs/README.md`](docs/README.md).

## Testes e verificações

```sh
(cd server && npm test)       # testes da API (Vitest)
npm run lint                  # ESLint
npm run build                 # build do front-end
```

O fluxo de CI (`.github/workflows/ci.yml`) roda o build do front-end e os testes do servidor a cada push na `main` e em cada pull request. Não há testes automatizados de interface; a suíte Playwright antiga foi arquivada em `_archive/testes/`.

## Documentação

- [`docs/README.md`](docs/README.md): índice técnico (estrutura, fluxo de dados, autenticação, variáveis de ambiente).
- [`docs/arquitetura.md`](docs/arquitetura.md): estrutura real de `src/` e `server/`.
- [`docs/paleta-de-cores.md`](docs/paleta-de-cores.md): cores do tema claro.
- [`server/README.md`](server/README.md): API, autenticação, banco e deploy.
- [`SECURITY.md`](SECURITY.md): política de segurança e como reportar vulnerabilidades.
- [`CHANGELOG.md`](CHANGELOG.md): histórico de mudanças.

## Contribuição

Contribuições são bem-vindas. Leia o [`CONTRIBUTING.md`](CONTRIBUTING.md), faça um fork, crie uma branch e abra um pull request. Para reportar problemas ou sugerir melhorias, abra uma issue no GitHub.

### Apoie o projeto

[![Sponsor](https://img.shields.io/badge/Sponsor-GitHub-pink.svg)](https://github.com/felixskmarcio)
[![PayPal](https://img.shields.io/badge/PayPal-00457C?style=flat&logo=paypal&logoColor=white)](https://www.paypal.com/invoice/p/#7VXJY445W6S2VG2L)

## Licença

Este projeto está licenciado sob a Licença MIT. Veja o arquivo [`LICENSE`](LICENSE) para detalhes.
