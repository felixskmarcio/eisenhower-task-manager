import { z } from 'zod';

// Aceita data-hora ISO (com fuso) ou só a data (AAAA-MM-DD), que é o que os campos de data
// do front enviam. Data sem hora vira meia-noite UTC, igual ao que `new Date('AAAA-MM-DD')`
// faz no navegador, então a exibição continua a mesma de hoje.
const isoDate = z
  .union([
    z.string().datetime({ offset: true }),
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
      .refine((d) => {
        // O zod roda o refine mesmo quando o regex falhou, então isto não pode lançar exceção.
        const t = Date.parse(`${d}T00:00:00.000Z`);
        return !Number.isNaN(t) && new Date(t).toISOString().startsWith(d);
      }, 'Data inexistente')
      .transform((d) => `${d}T00:00:00.000Z`),
  ]);

/**
 * Campos que o cliente pode enviar. `.strict()` rejeita qualquer campo a mais
 * (user_id, id, created_at...), o que impede "mass assignment": o dono da tarefa
 * é sempre o usuário do token.
 *
 * quadrant aceita 0-4: o front-end usa 0-3 na Matrix e 1-4 em services/utils.ts.
 * Essa divergência é anterior à API e será resolvida na fase 2, ao ligar o front-end.
 */
const taskFields = {
  title: z.string().trim().min(1, 'Título é obrigatório').max(200),
  description: z.string().max(5000).nullable(),
  urgency: z.number().int().min(1).max(10),
  importance: z.number().int().min(1).max(10),
  quadrant: z.number().int().min(0).max(4),
  completed: z.boolean(),
  start_date: isoDate.nullable(),
  due_date: isoDate.nullable(),
  tags: z.array(z.string().trim().min(1).max(64)).max(50),
  time_spent: z.number().int().min(0).max(31_536_000),
};

export const createTaskSchema = z
  .object({
    ...taskFields,
    // Id opcional gerado pelo cliente (UUID). O app cria a tarefa na tela antes de ir ao
    // servidor; mandar o mesmo id evita que o servidor invente outro e que as próximas
    // atualizações não encontrem a tarefa. Só na criação; em atualização o id vem da URL.
    id: z.string().uuid('Identificador inválido'),
  })
  .partial()
  .required({ title: true })
  .strict();

export const updateTaskSchema = z
  .object({ ...taskFields })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Envie ao menos um campo para atualizar' });

export const tagIdParam = z.string().trim().min(1).max(64);

export const tagBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Nome é obrigatório').max(40),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Cor inválida'),
    type: z.enum(['project', 'context', 'lifearea']),
  })
  .strict();

export const initTagsSchema = z
  .object({ items: z.array(tagBodySchema.extend({ id: tagIdParam })).max(200) })
  .strict();

export const uuidParam = z.string().uuid('Identificador inválido');

export const upsertProfileSchema = z
  .object({
    nome: z.string().trim().min(1).max(120),
    // Sem e-mail: ele identifica a conta (login e vínculo com o Google) e não é verificado.
    // A foto não se define mais aqui (fase 4): só null, para remover. Para trocar a foto,
    // use POST /api/profile/photo (multipart), que valida e reprocessa a imagem de verdade.
    foto_url: z.null(),
  })
  .partial()
  .strict();

export const adminListQuerySchema = z.object({
  role: z.enum(['ADM', 'USER']).optional(),
  active: z.enum(['true', 'false']).optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
});

export const adminResetPasswordSchema = z
  .object({ password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(128) })
  .strict();

export const adminCreateUserSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(128),
    nome: z.string().trim().min(1).max(120),
    role: z.enum(['ADM', 'USER']).default('USER'),
  })
  .strict();

export const adminUpdateUserSchema = z
  .object({
    role: z.enum(['ADM', 'USER']),
    active: z.boolean(),
    nome: z.string().trim().min(1).max(120),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Envie ao menos um campo para atualizar' });

export const userIdParam = z.string().min(1).max(128);
