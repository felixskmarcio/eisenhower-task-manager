import 'dotenv/config';
import { signToken } from '../src/auth.js';
import { loadConfig } from '../src/config.js';

/**
 * Gera um token de DESENVOLVIMENTO para testar a API à mão (curl/Postman), enquanto o
 * login próprio não existe (fase 3). Uso: npm run mint-token -- <id-do-usuario> [minutos]
 * O token assina com o JWT_SECRET do seu .env: nunca rode isto com o segredo de produção
 * em máquina compartilhada, e não cole o resultado em chats ou tickets.
 */
const [userId, minutes] = process.argv.slice(2);
if (!userId) {
  console.error('Uso: npm run mint-token -- <id-do-usuario> [validade-em-minutos]');
  process.exit(1);
}
const config = loadConfig();
console.log(signToken(config, userId, Number(minutes ?? 60) * 60));
