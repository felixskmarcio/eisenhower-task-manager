import { ApiError, apiRequest } from './apiClient';

export type UserRole = 'ADM' | 'USER';

export interface UserProfile {
  id: string;
  nome: string | null;
  email: string | null;
  foto_url: string | null;
  role: UserRole;
  active: boolean;
  criado_em: string;
  atualizado_em: string;
}

// O servidor decide pelo usuário do TOKEN: estas consultas valem para o próprio usuário
// logado (é assim que o app as usa) e o parâmetro userId não é enviado.
export const isAdmin = async (userId: string): Promise<boolean> => (await getUserRole(userId)) === 'ADM';

export const getUserRole = async (_userId: string): Promise<UserRole | null> => {
  try {
    const profile = await apiRequest<{ role?: string }>('GET', '/api/profile');
    return profile.role === 'ADM' ? 'ADM' : 'USER';
  } catch {
    return null;
  }
};

export const getAllUsers = async (
  page: number = 1,
  pageSize: number = 10,
  filters?: {
    search?: string;
    role?: UserRole | '';
    active?: boolean | null;
  },
  _sortBy?: string,
  _sortOrder?: 'asc' | 'desc',
): Promise<{ users: UserProfile[]; total: number }> => {
  // O servidor ordena por criado_em (mais novos primeiro); sortBy/sortOrder não são enviados.
  try {
    const qs = new URLSearchParams({ limit: String(pageSize), offset: String((page - 1) * pageSize) });
    if (filters?.search) qs.set('q', filters.search);
    if (filters?.role) qs.set('role', filters.role);
    if (filters?.active !== null && filters?.active !== undefined) qs.set('active', String(filters.active));
    const res = await apiRequest<{ items: UserProfile[]; total: number }>('GET', `/api/admin/users?${qs.toString()}`);
    return { users: res.items.map((u) => ({ ...u, role: u.role || 'USER', active: u.active !== false })), total: res.total };
  } catch (error) {
    console.error('Erro ao buscar usuários:', error);
    return { users: [], total: 0 };
  }
};

export const createUser = async (userData: {
  email: string;
  nome: string;
  senha: string;
  role: UserRole;
}): Promise<{ success: boolean; error?: string; userId?: string }> => {
  try {
    const created = await apiRequest<{ id: string }>('POST', '/api/admin/users', {
      email: userData.email,
      password: userData.senha,
      nome: userData.nome,
      role: userData.role,
    });
    return { success: true, userId: created.id };
  } catch (error) {
    if (error instanceof ApiError) return { success: false, error: error.message };
    return { success: false, error: error instanceof Error ? error.message : 'Erro desconhecido' };
  }
};

const API_NO_EMAIL_OR_PASSWORD_CHANGE = 'Trocar e-mail ou senha de outro usuário ainda não está disponível no servidor próprio.';

export const updateUser = async (
  userId: string,
  userData: Partial<{
    nome: string;
    email: string;
    role: UserRole;
    active: boolean;
    senha: string;
  }>,
): Promise<{ success: boolean; error?: string }> => {
  if (userData.email || userData.senha) return { success: false, error: API_NO_EMAIL_OR_PASSWORD_CHANGE };
  try {
    await apiRequest('PATCH', `/api/admin/users/${encodeURIComponent(userId)}`, {
      ...(userData.nome !== undefined ? { nome: userData.nome } : {}),
      ...(userData.role !== undefined ? { role: userData.role } : {}),
      ...(userData.active !== undefined ? { active: userData.active } : {}),
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Erro desconhecido' };
  }
};

export const deactivateUser = async (userId: string): Promise<{ success: boolean; error?: string }> => updateUser(userId, { active: false });

export const activateUser = async (userId: string): Promise<{ success: boolean; error?: string }> => updateUser(userId, { active: true });

export const resetUserPassword = async (userId: string, password: string): Promise<{ success: boolean; error?: string }> => {
  try {
    await apiRequest('POST', `/api/admin/users/${encodeURIComponent(userId)}/password`, { password });
    return { success: true };
  } catch (error) {
    if (error instanceof ApiError) return { success: false, error: error.message };
    return { success: false, error: error instanceof Error ? error.message : 'Erro desconhecido' };
  }
};

export const deleteUser = async (userId: string): Promise<{ success: boolean; error?: string }> => {
  try {
    await apiRequest('DELETE', `/api/admin/users/${encodeURIComponent(userId)}`);
    return { success: true };
  } catch (error) {
    if (error instanceof ApiError) return { success: false, error: error.message };
    return { success: false, error: error instanceof Error ? error.message : 'Erro desconhecido' };
  }
};
