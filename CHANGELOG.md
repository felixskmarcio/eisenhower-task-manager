# Changelog

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Adicionado
- Servidor próprio (pasta `server/`): API Node + Express + PostgreSQL com tarefas, tags, perfil, administração, auditoria e fotos de perfil em disco.
- Login próprio (e-mail e senha, tokens JWT com renovação rotativa) e login com Google sem Firebase.
- Painel de administração: criar, editar, ativar/desativar e excluir usuários.
- Matriz e app refeitos a partir da crítica de design.
- Nova landing page com animação WebGL e telas de login/carregamento no novo estilo.
- Stack de deploy para VPS com Docker Compose (`deploy/vps/` e `server/Dockerfile`).
- Testes do servidor com Vitest (`server/test/`) e CI no GitHub Actions (`.github/workflows/ci.yml`).
- Política de segurança, Código de Conduta e Guia de Contribuição revisados.

### Segurança
- Login com Google não se vincula mais sozinho a uma conta com senha, e o perfil não permite trocar o e-mail.

### Corrigido
- Google Calendar não duplica eventos: sincronizar de novo atualiza o evento de cada tarefa pendente.
- Editar uma tarefa não apaga mais o tempo de foco acumulado; o botão "Excluir" da janela de edição funciona; o que está sendo digitado não se perde quando a tela atualiza.
- A cópia offline das tarefas é separada por conta, e a autorização do Google Calendar é descartada ao sair.
- Google Calendar usa o quadrante, a data e os nomes de tags corretos.
- Admin: editar nome ou perfil de um usuário volta a funcionar; excluir um usuário remove também o vínculo com o Google.
- Deploy: limite de login por pessoa (e não global) atrás de Traefik e nginx; `ALLOW_REGISTRATION` passa a valer no VPS e no login com Google.
- Fotos de perfil carregam quando a API está em outra origem.
- Contagem de sessões do Pomodoro, telas de carregamento e um só nome por quadrante.

### Alterado
- Tema único claro: o modo escuro e o seletor de temas foram removidos.
- Documentação reescrita para refletir o código real (README, `docs/`, `server/README.md`).
- Sem recuperação de senha por e-mail: a tela orienta a pedir a um administrador, que redefine a senha na tela de Admin.

### Removido
- Service worker antigo que bloqueava o login do Google.
- Página `/introduction`, `public/offline.html` e as imagens BMP sem uso.
- Supabase e Firebase (substituídos pelo servidor próprio).
- Importação do Notion (sem tela; código arquivado em `_archive/src-morto/`).
- Deploy na Vercel e configuração Docker/nginx antiga da raiz (arquivados em `_archive/limpeza-2026-12-24/`).
- Suíte de testes Playwright (arquivada em `_archive/testes/`).

## [1.3.0] - 2025-07-29

### Adicionado
- Integração aprimorada com Google Calendar para sincronização de tarefas
- Novos componentes para melhorar a experiência do usuário
- Arquivos de teste para configuração do Firebase

### Alterado
- Refatoração do componente SupabaseIntegration com melhor tratamento de erros
- Removido componente MarkdownImport não utilizado
- Corrigidas importações no SettingsPage.tsx
- Atualizadas dependências do projeto para versões mais recentes

### Técnico
- Atualizada versão do projeto de 1.2.0 para 1.3.0
- Melhorias na integração com serviços externos (Firebase, Google Calendar)

## [1.2.0] - 2025-01-27

### Alterado
- Atualizada versão principal do projeto de 0.0.0 para 1.2.0
- Sincronizada versão exibida no Layout.tsx de 1.1.1 para 1.2.0
- Sincronizada versão exibida no SettingsPage.tsx de 1.0.0 para 1.2.0
- Atualizadas dependências do projeto para versões mais recentes

### Segurança
- Identificadas vulnerabilidades moderadas no esbuild (dependência do Vite)
- Nota: As vulnerabilidades identificadas são relacionadas ao servidor de desenvolvimento e não afetam a produção

### Técnico
- Mantida consistência de versionamento em todo o projeto
- Documentação de changelog criada para futuras atualizações

---

## Versões Anteriores

### [1.1.1] - Data desconhecida
- Versão anterior identificada no Layout.tsx

### [1.0.0] - Data desconhecida
- Versão anterior identificada no SettingsPage.tsx
- Versão inicial do projeto