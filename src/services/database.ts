import { Task, DatabaseResponse } from './types';
import { apiCreateTask, apiDeleteTask, apiGetTask, apiListTasks, apiUpdateTask } from './taskApi';

// As tarefas vivem no servidor próprio (server/). O userId é ignorado nas funções abaixo:
// o servidor identifica o usuário pelo token da requisição, não por um parâmetro do cliente.
const viaApi = async <T>(fn: () => Promise<T>): Promise<DatabaseResponse<T>> => {
  try {
    return { data: await fn(), error: null };
  } catch (error) {
    return { data: null, error: error instanceof Error ? error : new Error('Erro desconhecido') };
  }
};

export const createTask = async (taskData: Partial<Task>, _userId?: string): Promise<DatabaseResponse<Task>> =>
  viaApi(() => apiCreateTask(taskData));

export const getTasks = async (_userId?: string): Promise<DatabaseResponse<Task[]>> => viaApi(() => apiListTasks());

export const updateTask = async (taskId: string, taskData: Partial<Task>, _userId?: string): Promise<DatabaseResponse<Task>> =>
  viaApi(() => apiUpdateTask(taskId, taskData));

export const deleteTask = async (taskId: string, _userId?: string): Promise<DatabaseResponse<null>> =>
  viaApi(async () => {
    await apiDeleteTask(taskId);
    return null;
  });

export const toggleTaskCompletion = async (taskId: string, completed: boolean, _userId?: string): Promise<DatabaseResponse<Task>> =>
  viaApi(() => apiUpdateTask(taskId, { completed }));

export const getTaskById = async (taskId: string, _userId?: string): Promise<DatabaseResponse<Task>> => viaApi(() => apiGetTask(taskId));
