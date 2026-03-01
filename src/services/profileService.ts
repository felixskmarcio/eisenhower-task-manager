import { supabase } from '@/integrations/supabase/client';

// Tamanho máximo para foto de perfil em bytes (500KB)
const MAX_PHOTO_SIZE = 500 * 1024;

/**
 * Busca o perfil completo do usuário na tabela profiles.
 */
export const getProfile = async (userId: string) => {
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

    if (error) {
        console.error('Erro ao buscar perfil:', error);
        return null;
    }

    return data;
};

/**
 * Atualiza o nome do usuário no perfil.
 */
export const updateProfileName = async (
    userId: string,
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

        const { error } = await supabase
            .from('profiles')
            .update({
                nome: nomeSanitizado,
                atualizado_em: new Date().toISOString(),
            } as any)
            .eq('id', userId);

        if (error) {
            console.error('Erro ao atualizar nome:', error);
            return { success: false, error: error.message };
        }

        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Erro desconhecido',
        };
    }
};

/**
 * Atualiza a foto de perfil (base64 data URL).
 */
export const updateProfilePhoto = async (
    userId: string,
    fotoUrl: string | null
): Promise<{ success: boolean; error?: string }> => {
    try {
        const { error } = await supabase
            .from('profiles')
            .update({
                foto_url: fotoUrl,
                atualizado_em: new Date().toISOString(),
            } as any)
            .eq('id', userId);

        if (error) {
            console.error('Erro ao atualizar foto:', error);
            return { success: false, error: error.message };
        }

        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Erro desconhecido',
        };
    }
};

/**
 * Converte um File em data URL (base64).
 * Valida tamanho máximo.
 */
export const fileToDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        if (file.size > MAX_PHOTO_SIZE) {
            reject(new Error(`A imagem deve ter no máximo ${MAX_PHOTO_SIZE / 1024}KB.`));
            return;
        }

        if (!file.type.startsWith('image/')) {
            reject(new Error('O arquivo selecionado não é uma imagem válida.'));
            return;
        }

        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Erro ao ler o arquivo.'));
        reader.readAsDataURL(file);
    });
};

/**
 * Altera a senha do usuário autenticado via Supabase.
 * Requer que o usuário confirme a senha atual.
 */
export const changePassword = async (
    currentPassword: string,
    newPassword: string
): Promise<{ success: boolean; error?: string }> => {
    try {
        // Validações da nova senha
        if (newPassword.length < 6) {
            return { success: false, error: 'A nova senha deve ter pelo menos 6 caracteres.' };
        }

        // Verificar senha atual fazendo login novamente
        const { data: sessionData } = await supabase.auth.getSession();
        const email = sessionData?.session?.user?.email;

        if (!email) {
            return { success: false, error: 'Sessão não encontrada. Faça login novamente.' };
        }

        // Validar a senha atual
        const { error: signInError } = await supabase.auth.signInWithPassword({
            email,
            password: currentPassword,
        });

        if (signInError) {
            return { success: false, error: 'Senha atual incorreta.' };
        }

        // Atualizar para a nova senha
        const { error: updateError } = await supabase.auth.updateUser({
            password: newPassword,
        });

        if (updateError) {
            console.error('Erro ao atualizar senha:', updateError);
            return { success: false, error: updateError.message };
        }

        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Erro desconhecido',
        };
    }
};

/**
 * Verifica se o usuário atual tem sessão Supabase ativa (login email/senha).
 */
export const hasSupabaseSession = async (): Promise<boolean> => {
    try {
        const { data } = await supabase.auth.getSession();
        return !!data?.session?.user?.email;
    } catch {
        return false;
    }
};
