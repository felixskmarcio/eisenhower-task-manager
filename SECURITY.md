# Política de Segurança

## Versões Suportadas

Atualmente, oferecemos suporte de segurança para as seguintes versões:

| Versão | Suportada          |
| ------ | ------------------ |
| 1.3.x  | :white_check_mark: |
| < 1.3  | :x:                |

## Reportando uma Vulnerabilidade

A segurança do Task Eagle Eye é uma prioridade. Se você descobrir uma vulnerabilidade de segurança, pedimos que nos ajude a resolvê-la de forma responsável.

### Como Reportar

**NÃO** abra uma issue pública para vulnerabilidades de segurança.

Em vez disso, envie um email para:
- **Email**: security@task-eagle-eye.com (não verificado: confirme com o responsável do projeto que esta caixa existe)
- **Assunto**: [SECURITY] Vulnerabilidade em Task Eagle Eye

### Informações a Incluir

Por favor, inclua as seguintes informações em seu relatório:

- **Descrição** da vulnerabilidade
- **Passos para reproduzir** o problema
- **Impacto potencial** da vulnerabilidade
- **Versão afetada** do software
- **Ambiente** onde foi descoberta (browser, OS, etc.)
- **Evidências** (screenshots, logs, etc.) se aplicável

### Processo de Resposta

1. **Confirmação** (24-48 horas): Confirmaremos o recebimento do seu relatório
2. **Avaliação** (3-5 dias): Avaliaremos a vulnerabilidade e sua severidade
3. **Correção** (7-14 dias): Desenvolveremos e testaremos uma correção
4. **Divulgação** (após correção): Publicaremos uma correção e, se apropriado, um aviso de segurança

### Reconhecimento

Reconhecemos e agradecemos pesquisadores de segurança responsáveis:

- Se desejar, seu nome será citado nos agradecimentos da correção
- Você será creditado no changelog da versão que corrige a vulnerabilidade

## Melhores Práticas de Segurança

### Para Usuários

- **Mantenha atualizado**: Use sempre a versão mais recente
- **Credenciais seguras**: Use senhas fortes e únicas
- **HTTPS**: Acesse sempre via HTTPS em produção
- **Logout**: Faça logout em dispositivos compartilhados

### Para Desenvolvedores

- **Dependências**: Mantenha dependências atualizadas
- **Secrets**: Nunca commite credenciais ou chaves de API
- **Validação**: Sempre valide e sanitize entradas do usuário
- **Autenticação**: Implemente autenticação e autorização adequadas
- **HTTPS**: Use HTTPS em produção

## O que o projeto aplica hoje

Esta lista foi conferida contra o código (dezembro de 2026).

### Autenticação e autorização
- Login próprio (e-mail e senha, hash scrypt) e login com Google (OAuth); o servidor verifica a assinatura do `id_token` (ver `server/`).
- Sessão com token JWT de acesso curto (15 min) e refresh token rotativo: cada um vale uma vez, e reapresentar um já usado encerra todas as sessões da pessoa.
- Senha errada e e-mail inexistente respondem igual, para não revelar quais e-mails existem.
- Isolamento por usuário na aplicação: o servidor identifica o usuário pelo token e filtra tudo por `user_id`. Não há row-level security no banco.
- Papel de administrador lido do banco a cada chamada; usuário desativado perde o acesso mesmo com token válido.
- Não há recuperação de senha por e-mail: quem esquecer a senha precisa pedir a um administrador para redefini-la.

### Proteção de dados e da API
- Validação das entradas com Zod; campos desconhecidos são recusados.
- Consultas SQL parametrizadas.
- Limite de requisições por IP (rotas de autenticação) e por usuário (escritas).
- Cabeçalhos de segurança com `helmet` e CORS por lista de origens (recusa `*` em produção).
- Corpo das requisições limitado em tamanho; erros internos não expõem detalhes ao cliente.
- Trilha de auditoria no servidor (`audit_logs`) para ações de administração e tentativas de acesso a dados de outro usuário.

### O que o projeto não faz (por enquanto)
- Não há proteção CSRF dedicada: a API usa token no cabeçalho `Authorization`, não cookie de sessão.
- Não há criptografia dos dados das tarefas no banco; só as senhas são protegidas por hash.
- A sessão fica no `localStorage` do navegador, legível por qualquer script da página (compromisso conhecido).
- Não há backup automático nem monitoramento de logs prontos no repositório: ficam por conta de quem opera o servidor.
- HTTPS é responsabilidade do proxy na frente da API e do front (nginx ou Traefik).

Detalhes técnicos: [`docs/README.md`](docs/README.md) e [`server/README.md`](server/README.md).

## Contato

Para questões relacionadas à segurança:
- **Email**: security@task-eagle-eye.com
- **Issues não-sensíveis**: [GitHub Issues](https://github.com/felixskmarcio/eisenhower-task-manager/issues)

---

**Obrigado por ajudar a manter o Task Eagle Eye seguro!** 🛡️