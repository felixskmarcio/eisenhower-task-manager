import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  /** postgres://usuario:senha@host:5432/banco */
  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatório'),
  /** true quando o Postgres exige TLS (bancos gerenciados). No mesmo host/rede Docker, deixe false. */
  DATABASE_SSL: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  /** Segredo HS256 dos tokens. Gere com: node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))" */
  JWT_SECRET: z.string().min(32, 'JWT_SECRET precisa ter pelo menos 32 caracteres'),
  JWT_ISSUER: z.string().min(1).default('task-eagle-eye'),
  JWT_AUDIENCE: z.string().min(1).default('task-eagle-eye-app'),
  /** Origens do front-end autorizadas (CORS), separadas por vírgula. */
  CORS_ORIGINS: z.string().default('http://localhost:5000'),
  /** Quantos proxies confiáveis existem na frente da API (nginx = 1). */
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  /** Permite criar conta em POST /api/auth/register. Desligue quando só o administrador deve cadastrar. */
  ALLOW_REGISTRATION: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  /** Pasta onde ficam os arquivos enviados (hoje só fotos de perfil, em UPLOADS_DIR/photos). */
  UPLOADS_DIR: z.string().min(1).default('uploads'),
  /** Roda as migrações ao subir. Útil em Docker; desligue se preferir rodar `npm run migrate` à mão. */
  MIGRATE_ON_START: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  /** Client ID do OAuth do Google (mesmo valor de VITE_GOOGLE_CLIENT_ID no front-end). Sem
   * isto, POST /api/auth/google recusa qualquer token com 501 (não configurado). */
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
});

export type Config = Omit<z.infer<typeof envSchema>, 'CORS_ORIGINS'> & { CORS_ORIGINS: string[] };

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(raiz)'}: ${i.message}`).join('\n');
    throw new Error(`Configuração inválida:\n${problems}`);
  }
  const { CORS_ORIGINS, ...rest } = parsed.data;
  const origins = CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (rest.NODE_ENV === 'production' && origins.includes('*')) {
    throw new Error('Configuração inválida: CORS_ORIGINS não pode ser "*" em produção');
  }
  return { ...rest, CORS_ORIGINS: origins };
}
