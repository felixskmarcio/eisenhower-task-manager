import { apiRequest } from './apiClient';
import type { Task } from './types';

/**
 * Tarefas pela API própria. Converte o que o front manda para o contrato do servidor:
 * o servidor rejeita campos que ele mesmo calcula (completed_at, created_at, user_id),
 * então eles são descartados aqui. O dono da tarefa é sempre o usuário do token.
 */

const dateField = (v: string | null | undefined): string | null | undefined => {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  return v;
};

function toPayload(task: Partial<Task>, opts: { withId: boolean }): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: opts.withId ? task.id : undefined,
    title: task.title?.trim(),
    description: task.description === undefined ? undefined : task.description,
    urgency: task.urgency,
    importance: task.importance,
    quadrant: task.quadrant,
    completed: task.completed,
    tags: task.tags,
    time_spent: task.time_spent,
    start_date: dateField(task.start_date),
  };
  // undefined = "não mexa nesse campo": tira do corpo em vez de mandar null por engano.
  for (const key of Object.keys(payload)) if (payload[key] === undefined) delete payload[key];
  return payload;
}

export const apiListTasks = async (): Promise<Task[]> => (await apiRequest<{ items: Task[] }>('GET', '/api/tasks')).items;

export const apiGetTask = (id: string): Promise<Task> => apiRequest<Task>('GET', `/api/tasks/${encodeURIComponent(id)}`);

export const apiCreateTask = (task: Partial<Task>): Promise<Task> => apiRequest<Task>('POST', '/api/tasks', toPayload(task, { withId: true }));

export const apiUpdateTask = (id: string, patch: Partial<Task>): Promise<Task> =>
  apiRequest<Task>('PATCH', `/api/tasks/${encodeURIComponent(id)}`, toPayload(patch, { withId: false }));

export const apiDeleteTask = (id: string): Promise<void> => apiRequest<void>('DELETE', `/api/tasks/${encodeURIComponent(id)}`);
