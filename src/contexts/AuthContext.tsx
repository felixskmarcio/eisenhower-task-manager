import React, { createContext, useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { clearCalendarAccessToken } from '@/services/googleIdentity';
import { updateProfileName, updateProfilePhoto, uploadProfilePhoto } from '@/services/profileService';
import { ApiError, apiRequest, UNAUTHORIZED_EVENT } from '@/services/apiClient';
import { apiLogin, apiRegister, apiLogout, apiVerifyCredentials, apiGoogleLogin, getStoredApiUser, hasApiSession, type ApiUser } from '@/services/apiAuth';

/** Usuário da sessão, no formato que o resto do app já espera (uid, email, displayName). */
export interface AppUser {
  uid: string;
  id: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface Profile {
  id: string;
  nome: string | null;
  email: string | null;
  foto_url: string | null;
  role: string;
  active: boolean;
}

interface AuthContextType {
  user: AppUser | null;
  profile: Profile | null;
  signUp: (email: string, password: string, nome: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  verifyUserCredentials: (email: string, password: string) => Promise<{ valid: boolean, message: string }>;
  updateProfile: (data: { nome?: string; foto_url?: string | null }) => Promise<{ success: boolean; error?: string }>;
  uploadPhoto: (file: File) => Promise<{ success: boolean; error?: string }>;
  refreshProfile: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const toAppUser = (u: ApiUser): AppUser => ({ uid: u.id, id: u.id, email: u.email, displayName: u.nome, photoURL: null });

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const fetchProfile = async (_userId: string) => {
    try {
      setProfile(await apiRequest<Profile>('GET', '/api/profile'));
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) console.error('Erro ao buscar perfil:', error);
    }
  };

  // A sessão vem do localStorage e é validada pela primeira chamada à API (que renova o
  // token se preciso).
  useEffect(() => {
    let isMounted = true;
    const stored = hasApiSession() ? getStoredApiUser() : null;
    if (stored) {
      setUser(toAppUser(stored));
      apiRequest<Profile>('GET', '/api/profile')
        .then((p) => isMounted && setProfile(p))
        .catch((error) => {
          if (!isMounted) return;
          // Sessão morta (refresh recusado) ou conta desativada: volta para o login.
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
            setUser(null);
            setProfile(null);
          }
        })
        .finally(() => isMounted && setLoading(false));
    } else {
      setLoading(false);
    }
    return () => {
      isMounted = false;
    };
  }, []);

  // Sessão encerrada no meio do uso (refresh recusado): volta ao login com aviso.
  useEffect(() => {
    if (!user) return;
    const onUnauthorized = () => {
      if (hasApiSession()) return;
      clearCalendarAccessToken();
      setUser(null);
      setProfile(null);
      toast({ title: 'Sua sessão expirou', description: 'Entre novamente para continuar.', variant: 'destructive' });
      navigate('/login');
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [user, navigate]);

  const signUp = async (email: string, password: string, nome: string) => {
    try {
      setLoading(true);
      const u = await apiRegister(email, password, nome);
      setUser(toAppUser(u));
      await fetchProfile(u.id);
      toast({ title: 'Cadastro realizado', description: 'Sua conta foi criada com sucesso. Você já está conectado.' });
      navigate('/dashboard');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'email_taken') {
        toast({
          title: 'Email já cadastrado',
          description: 'Este email já está sendo usado. Tente fazer login.',
          variant: 'destructive',
          action: {
            label: 'Ir para login',
            onClick: () => navigate('/login', { state: { defaultValues: { email } } }),
          },
        });
      } else {
        toast({ title: 'Erro no cadastro', description: error instanceof Error ? error.message : 'Não foi possível criar a conta.', variant: 'destructive' });
      }
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      setLoading(true);
      const u = await apiLogin(email, password);
      setUser(toAppUser(u));
      await fetchProfile(u.id);
      toast({ title: 'Login realizado', description: 'Bem-vindo de volta!' });
      navigate('/dashboard');
    } catch (error) {
      // AuthPage lê code/message para mostrar o erro no formulário.
      const e = new Error(error instanceof Error ? error.message : 'Não foi possível entrar.') as Error & { code?: string };
      e.code = error instanceof ApiError ? error.code : 'error';
      throw e;
    } finally {
      setLoading(false);
    }
  };

  // idToken vem do Google Identity Services no navegador (ver services/googleIdentity.ts).
  const handleGoogleSignIn = async (idToken: string) => {
    try {
      setLoading(true);
      const u = await apiGoogleLogin(idToken);
      setUser(toAppUser(u));
      await fetchProfile(u.id);
      toast({ title: 'Login realizado com sucesso', description: 'Bem-vindo de volta!' });
      navigate('/dashboard');
    } catch (error) {
      toast({
        title: 'Erro no login',
        description: error instanceof Error ? error.message : 'Não foi possível fazer login com o Google. Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await apiLogout();
    } finally {
      clearCalendarAccessToken();
      queryClient.clear();
      const theme = localStorage.getItem('theme');
      const hasVisitedBefore = localStorage.getItem('hasVisitedBefore');
      localStorage.clear();
      if (theme) localStorage.setItem('theme', theme);
      if (hasVisitedBefore) localStorage.setItem('hasVisitedBefore', hasVisitedBefore);
      setUser(null);
      setProfile(null);
      navigate('/login');
    }
  };

  const verifyUserCredentials = async (email: string, password: string) => {
    const valid = await apiVerifyCredentials(email, password);
    return { valid, message: valid ? 'Credenciais válidas' : 'Senha incorreta' };
  };

  // Atualiza nome e/ou foto do perfil do usuário logado
  const handleUpdateProfile = async (data: { nome?: string; foto_url?: string | null }): Promise<{ success: boolean; error?: string }> => {
    const userId = user?.id;
    if (!userId) {
      return { success: false, error: 'Usuário não autenticado.' };
    }

    try {
      if (data.nome !== undefined) {
        const nameResult = await updateProfileName(userId, data.nome);
        if (!nameResult.success) return nameResult;
      }

      if (data.foto_url !== undefined) {
        const photoResult = await updateProfilePhoto(userId, data.foto_url);
        if (!photoResult.success) return photoResult;
      }

      await fetchProfile(userId);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro desconhecido',
      };
    }
  };

  // Re-busca o perfil do usuário logado
  const handleRefreshProfile = async () => {
    const userId = user?.id;
    if (userId) {
      await fetchProfile(userId);
    }
  };

  // Envia a foto como arquivo de verdade: o servidor reprocessa (valida, redimensiona,
  // remove metadados) antes de salvar em disco.
  const handleUploadPhoto = async (file: File): Promise<{ success: boolean; error?: string }> => {
    const userId = user?.id;
    if (!userId) return { success: false, error: 'Usuário não autenticado.' };
    const result = await uploadProfilePhoto(file);
    if (!result.success) return result;
    await fetchProfile(userId);
    return { success: true };
  };

  const value = {
    user,
    profile,
    signUp,
    signIn,
    signInWithGoogle: handleGoogleSignIn,
    signOut: handleSignOut,
    verifyUserCredentials,
    updateProfile: handleUpdateProfile,
    uploadPhoto: handleUploadPhoto,
    refreshProfile: handleRefreshProfile,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
};
