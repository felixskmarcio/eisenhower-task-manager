# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Equipes pequenas que compartilham prioridades e precisam decidir, juntas e individualmente, o que fazer agora, agendar, delegar ou eliminar. Situação de uso: planejamento do dia/semana e execução focada de tarefas. (Confirmado pelo dono; a existência de rota de administração no código é compatível, mas o modelo de compartilhamento entre membros está por confirmar.)

## Product Purpose
Task Eagle Eye ("Gerencie suas tarefas com a precisão de uma águia") é um gerenciador de tarefas baseado na Matriz de Eisenhower. Existe para tirar a priorização do improviso: cada tarefa é classificada por urgência e importância e depois executada com foco. Sucesso: o usuário sabe o que fazer a seguir e o faz sem se distrair.

## Positioning
A Matriz de Eisenhower é o centro do produto (não uma lista com filtros), unida a foco de execução (temporizador Pomodoro) e à integração com o Google Calendar. Em 2026-12-22 o dono decidiu por um tema único (claro); o componente TrueFocus e a importação do Notion ficaram sem tela e foram arquivados em `_archive/src-morto/`.

## Operating Context
App web (React, Vite, servidor próprio Node+PostgreSQL em `server/`) com landing page pública, autenticação (e-mail/senha e Google OAuth), matriz de tarefas, tags, temporizador, perfil e configurações. Não é um PWA instalável: não há manifesto do app; existe apenas um service worker simples de cache em `public/security-sw.js` (não verificado se continua em uso). Não prometa instalação nem modo offline em textos de produto.

## Capabilities and Constraints
- Idioma: português do Brasil em toda a interface e nos textos novos.
- Tema único (claro), por decisão do dono em 2026-12-22. Os múltiplos temas e o seletor foram removidos (código em `_archive/src-morto/`); reintroduzi-los é uma nova decisão de produto.
- Integração ativa: Google Calendar. A importação do Notion não tem tela hoje (código arquivado).
- Indefinido: modelo de colaboração em equipe (papéis, compartilhamento de quadros).

## Brand Commitments
Nome: Task Eagle Eye. Mascote/metáfora de águia (olho de águia, precisão). Logo existente em `src/components/ui/app-logo.tsx`.

## Evidence on Hand
Capturas de tela em `.github/PrintScreens/`. A landing tem componente de depoimentos: confirmar se o conteúdo é real antes de reutilizá-lo; não inventar depoimentos, números ou preços.

## Product Principles
1. A matriz vem primeiro: toda tarefa tem um quadrante.
2. Decidir é rápido, executar é focado.
3. Legibilidade primeiro: o tema único precisa ser acessível; qualquer personalização futura não pode custar contraste.
4. Texto em português claro, sem jargão de produtividade.

## Accessibility & Inclusion
Piso: WCAG AA (contraste, foco visível por teclado, alvos de toque de pelo menos 44px).
