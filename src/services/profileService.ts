import { ApiError, apiRequest, apiUpload } from './apiClient';
import { apiChangePassword, hasApiSession } from './apiAuth';

// Tamanho máximo para foto de perfil em bytes (500KB)
const MAX_PHOTO_SIZE = 500 * 1024;

/**
 * Busca o perfil completo do usuário logado.
 */
export const getProfile = async (_userId: string) => {
    try {
        return await apiRequest<Record<string, unknown>>('GET', '/api/profile');
    } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) console.error('Erro ao buscar perfil:', error);
        return null;
    }
};

/**
 * Atualiza o nome do usuário no perfil.
 */
export const updateProfileName = async (
    _userId: string,
    nome: string
): Promise<{ success: boolean; error?: string }> => {
    try {
        const nomeSanitizado = nome.trim();

        if (!nomeSanitizado || nomeSanitizado.length < 2) {
            return { success: false, error: 'Nome deve ter pelo menos 2 caracteres.' };
        }

        if (nomeSanitizado.length > 100) {
            return { success: false, error: 'Nome deve ter no máximo 100 caracteres.' };
        }

        await apiRequest('PUT', '/api/profile', { nome: nomeSanitizado });
        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Erro desconhecido',
        };
    }
};

/**
 * Remove a foto de perfil. Para trocar por uma foto nova, use uploadProfilePhoto.
 */
export const updateProfilePhoto = async (
    _userId: string,
    fotoUrl: string | null
): Promise<{ success: boolean; error?: string }> => {
    try {
        if (fotoUrl !== null) return { success: false, error: 'Use uploadProfilePhoto para enviar uma foto nova.' };
        await apiRequest('PUT', '/api/profile', { foto_url: null });
        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Erro desconhecido',
        };
    }
};

/**
 * Envia a foto de perfil como arquivo: o servidor reprocessa a imagem (valida que é de
 * verdade, redimensiona, remove metadados) antes de salvar em disco.
 */
export const uploadProfilePhoto = async (file: File): Promise<{ success: boolean; error?: string; foto_url?: string | null }> => {
    if (file.size > MAX_PHOTO_SIZE) return { success: false, error: `A imagem deve ter no máximo ${MAX_PHOTO_SIZE / 1024}KB.` };
    if (!file.type.startsWith('image/')) return { success: false, error: 'O arquivo selecionado não é uma imagem válida.' };
    try {
        const form = new FormData();
        form.append('photo', file);
        const profile = await apiUpload<{ foto_url: string | null }>('/api/profile/photo', form);
        return { success: true, foto_url: profile.foto_url };
    } catch (error) {
        return { success: false, error: error instanceof ApiError ? error.message : error instanceof Error ? error.message : 'Erro desconhecido' };
    }
};

/**
 * Altera a senha do usuário autenticado.
 */
export const changePassword = async (
    currentPassword: string,
    newPassword: string
): Promise<{ success: boolean; error?: string }> => {
    if (newPassword.length < 8) return { success: false, error: 'A nova senha deve ter pelo menos 8 caracteres.' };
    try {
        await apiChangePassword(currentPassword, newPassword);
        return { success: true };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : 'Erro desconhecido' };
    }
};

/**
 * Verifica se o usuário atual tem sessão ativa (login por e-mail e senha).
 */
export const hasPasswordSession = async (): Promise<boolean> => hasApiSession();
