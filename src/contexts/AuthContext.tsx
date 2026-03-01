import React, { createContext, useState, useEffect, useContext } from 'react';
import { User } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { updateProfileName, updateProfilePhoto } from '@/services/profileService';
import { Button } from '@/components/ui/button';
import {
  signInWithGoogle,
  signInWithEmail,
  createUserWithEmail,
  signOut as authSignOut,
  getCurrentUser,
  subscribeToAuthChanges,
  resetPassword as authResetPassword,
  verifyCredentials,
  checkIfUserExists,
  handleRedirectResult,
  waitForFirebaseAuth
} from '@/services/auth';

interface AuthContextType {
  user: User | null;
  profile: any | null;
  signUp: (email: string, password: string, nome: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  verifyUserCredentials: (email: string, password: string) => Promise<{ valid: boolean, message: string }>;
  updateProfile: (data: { nome?: string; foto_url?: string | null }) => Promise<{ success: boolean; error?: string }>;
  refreshProfile: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);



export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const fetchProfile = async (userId: string) => {
    try {
      console.log('Buscando perfil para o usuário ID:', userId);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (data && !error) {
        console.log('Perfil encontrado no Supabase:', data);
        setProfile(data);
        return;
      }

      const currentUser = getCurrentUser();
      if (currentUser) {
        console.log('Usando dados do perfil do Firebase:', {
          id: currentUser.uid,
          displayName: currentUser.displayName,
          email: currentUser.email
        });
        setProfile({
          id: currentUser.uid,
          nome: currentUser.displayName || 'Usuário',
          email: currentUser.email,
          foto_url: currentUser.photoURL
        });
      }
    } catch (error) {
      console.error('Erro ao buscar perfil:', error);
    }
  };

  useEffect(() => {
    console.log('AuthProvider: Inicializando...');
    let isMounted = true;

    // Verificar se há sessão do Supabase
    const checkSupabaseSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user && isMounted) {
          console.log('Sessão do Supabase encontrada:', session.user.email);
          const supabaseUser = session.user;
          console.log('Definindo usuário do Supabase:', supabaseUser.email);
          // Definir o usuário do Supabase (convertido para o formato esperado)
          setUser(supabaseUser as unknown as User);
          fetchProfile(supabaseUser.id);
          setLoading(false);
          return true; // Sessão encontrada
        }
        return false; // Sem sessão
      } catch (error) {
        console.error('Erro ao verificar sessão do Supabase:', error);
        return false;
      }
    };

    // Configurar listener de mudanças de autenticação do Supabase
    const { data: { subscription: supabaseSubscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Supabase auth state changed:', event, session?.user?.email);
        if (session && session.user && isMounted) {
          setUser(session.user as unknown as User);
          fetchProfile(session.user.id);
        } else if (event === 'SIGNED_OUT' && isMounted) {
          // Só limpar se foi um logout explícito do Supabase
          const firebaseUser = getCurrentUser();
          if (!firebaseUser) {
            setUser(null);
            setProfile(null);
          }
        }
        // Removido setLoading(false) para evitar race condition na inicialização
      }
    );

    // Configurar observador de alteração no estado de autenticação do Firebase
    const unsubscribeFirebase = subscribeToAuthChanges((currentUser) => {
      console.log('Estado de autenticação Firebase alterado:', currentUser ? `Usuário: ${currentUser.email}` : 'Não autenticado');

      if (currentUser && isMounted) {
        setUser(currentUser);
        setTimeout(() => {
          fetchProfile(currentUser.uid);
        }, 0);
        // Removido setLoading(false) para deixar o initialize() terminar primeiro
      }
      // Não definir null aqui - deixar o Supabase gerenciar isso
    });

    // Verificar se há resultado de redirecionamento pendente
    const checkRedirectResult = async () => {
      try {
        console.log('🔍 Checking for redirect result...');
        const redirectUser = await handleRedirectResult();
        if (redirectUser) {
          console.log('✅ Redirect login successful:', redirectUser.email);
        }
      } catch (error) {
        console.error('❌ Error handling redirect result:', error);
      }
    };

    // Inicialização assíncrona
    const initialize = async () => {
      try {
        console.log('Aguardando inicialização do Firebase e Supabase...');
        // Aguardar o Firebase resolver o estado inicial em paralelo com uma checagem local
        await waitForFirebaseAuth();

        // Verificar usuário atual do Firebase primeiro
        const firebaseUser = getCurrentUser();
        if (firebaseUser) {
          console.log('Usuário já autenticado no Firebase:', firebaseUser.email);
          if (isMounted) {
            setUser(firebaseUser);
            fetchProfile(firebaseUser.uid);
            setLoading(false);
          }
          return;
        }

        // Verificar sessão do Supabase
        console.log('Nenhum usuário autenticado no Firebase, verificando Supabase...');
        const hasSupabaseSession = await checkSupabaseSession();

        if (!hasSupabaseSession) {
          // Verificar redirecionamento do Google
          await checkRedirectResult();
          if (isMounted) {
            setLoading(false);
          }
        }
      } catch (error) {
        console.error('Erro ao inicializar autenticação:', error);
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initialize();

    return () => {
      console.log('AuthProvider: Cancelando subscrições de autenticação');
      isMounted = false;
      unsubscribeFirebase();
      supabaseSubscription.unsubscribe();
    };
  }, []);

  const signUp = async (email: string, password: string, nome: string) => {
    try {
      console.log('Iniciando processo de cadastro para:', email);
      setLoading(true);



      const userExists = await checkIfUserExists(email);
      if (userExists) {
        console.log('Usuário já existe:', email);
        toast({
          title: "Email já cadastrado",
          description: "Este email já está sendo usado. Tente fazer login ou recuperar sua senha.",
          variant: "destructive",
          action: (
            <Button variant="outline" onClick={() => navigate('/login', { state: { defaultValues: { email } } })}>
              Ir para login
            </Button>
          )
        });
        setLoading(false);
        return;
      }

      // Tentar primeiro no Supabase
      try {
        console.log('Tentando criar usuário no Supabase para:', email);
        const { data: supabaseUser, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              nome: nome
            }
          }
        });

        if (error) {
          console.error('Erro ao criar usuário no Supabase:', error);
          throw error;
        }

        if (supabaseUser.user) {
          console.log('Usuário criado com sucesso no Supabase, ID:', supabaseUser.user.id);
          setUser(supabaseUser.user as unknown as User);

          // O perfil deve ser criado automaticamente pelo trigger
          console.log('Aguardando criação do perfil pelo trigger...');

          toast({
            title: "Cadastro realizado",
            description: "Sua conta foi criada com sucesso. Você já está conectado."
          });

          navigate('/dashboard');
          return;
        }
      } catch (supabaseError) {
        console.error('Falha ao criar usuário no Supabase, tentando Firebase:', supabaseError);
      }

      // Fallback para Firebase se Supabase falhar
      const newUser = await createUserWithEmail(email, password);

      if (newUser) {
        console.log('Usuário criado com sucesso no Firebase, ID:', newUser.uid);
        try {
          console.log('Criando perfil no Supabase para usuário do Firebase');
          await supabase.from('profiles').insert({
            id: newUser.uid,
            nome: nome,
            email: email
          });
          console.log('Perfil criado com sucesso no Supabase');
        } catch (error) {
          console.log('Erro ao criar perfil no Supabase:', error);
        }

        toast({
          title: "Cadastro realizado",
          description: "Sua conta foi criada com sucesso. Você já está conectado."
        });

        navigate('/dashboard');
      }
    } catch (error: any) {
      console.error('Erro no cadastro:', error);

      if (error.code === 'auth/email-already-in-use') {
        toast({
          title: "Email já cadastrado",
          description: "Este email já está sendo usado. Tente fazer login ou recuperar sua senha.",
          variant: "destructive",
          action: (
            <Button variant="outline" onClick={() => navigate('/login', { state: { defaultValues: { email } } })}>
              Ir para login
            </Button>
          )
        });
      } else {
        toast({
          title: "Erro no cadastro",
          description: error.message || "Ocorreu um erro ao tentar criar sua conta.",
          variant: "destructive"
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      console.log('Iniciando processo de login para:', email);
      setLoading(true);



      // Tentar login no Supabase primeiro
      try {
        console.log('Tentando login no Supabase para:', email);
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) {
          console.error('Erro no login com Supabase:', error);
          // Se o erro for de credenciais inválidas, lance o erro para ser capturado logo abaixo
          if (error.message?.includes('Invalid login credentials')) {
            const customError = new Error('Credenciais inválidas');
            customError.name = 'AuthError';
            (customError as any).code = 'invalid_credentials';
            (customError as any).message = 'Senha incorreta ou usuário não encontrado';
            throw customError;
          }
        } else if (data.user) {
          console.log('Login com Supabase bem-sucedido para:', email);
          setUser(data.user as unknown as User);

          // Buscar perfil
          fetchProfile(data.user.id);

          toast({
            title: "Login realizado",
            description: "Bem-vindo de volta!"
          });

          navigate('/dashboard');
          return;
        }
      } catch (supabaseError: any) {
        console.error('Falha no login com Supabase:', supabaseError);
        throw supabaseError; // Relanç0a o erro para ser capturado
      }

      // Verificar se o usuário existe antes de tentar o login do Firebase
      const userExists = await checkIfUserExists(email);
      if (!userExists) {
        console.log('Usuário não encontrado em nenhum provedor:', email);
        const notFoundError = new Error('Usuário não encontrado');
        (notFoundError as any).code = 'auth/user-not-found';
        (notFoundError as any).message = 'Este email não está cadastrado em nosso sistema';
        throw notFoundError;
      }

      // Tentar com Firebase como fallback
      try {
        const loggedUser = await signInWithEmail(email, password);

        if (loggedUser) {
          console.log('Login com Firebase bem-sucedido para:', email);
          toast({
            title: "Login realizado",
            description: "Bem-vindo de volta!"
          });
          navigate('/dashboard');
        }
      } catch (firebaseError: any) {
        console.error('Erro no login com Firebase:', firebaseError);
        throw firebaseError;
      }

    } catch (error: any) {
      console.error('Erro geral no login:', error);
      throw error; // Relançar o erro para ser capturado pelo componente
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      console.log('Iniciando login com Google via Firebase');
      setLoading(true);

      const googleUser = await signInWithGoogle();
      console.log('Usuário retornado do Firebase:', googleUser);

      if (googleUser) {
        console.log('Login com Google realizado com sucesso via Firebase, ID:', googleUser.uid);

        // Tentar criar/atualizar perfil no Supabase
        try {
          console.log('Criando/atualizando perfil no Supabase para usuário do Google');
          await supabase.from('profiles')
            .upsert({
              id: googleUser.uid,
              nome: googleUser.displayName || 'Usuário Google',
              email: googleUser.email,
              foto_url: googleUser.photoURL
            });
          console.log('Perfil atualizado com sucesso no Supabase');
        } catch (error) {
          console.log('Erro ao atualizar perfil no Supabase:', error);
        }

        toast({
          title: "Login realizado com sucesso",
          description: "Bem-vindo de volta!"
        });

        navigate('/dashboard');
      } else {
        console.log('Nenhum usuário retornado do Firebase');
      }

    } catch (error: any) {
      console.error('Erro detalhado no login Google:', {
        code: error.code,
        message: error.message,
        stack: error.stack,
        fullError: error
      });

      // Mensagem de erro mais específica baseada no código
      let errorMessage = "Não foi possível fazer login com o Google. Tente novamente.";

      if (error.code === 'auth/popup-closed-by-user') {
        errorMessage = "A janela de login foi fechada. Tente novamente.";
      } else if (error.code === 'auth/popup-blocked') {
        errorMessage = "O popup foi bloqueado pelo navegador. Permita popups e tente novamente.";
      } else if (error.code === 'auth/unauthorized-domain') {
        errorMessage = "Domínio não autorizado. Verifique a configuração do Firebase.";
      } else if (error.code === 'auth/operation-not-allowed') {
        errorMessage = "Login com Google não está habilitado. Verifique a configuração.";
      }

      toast({
        title: "Erro no login",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      console.log('Iniciando processo de logout');
      setLoading(true);



      // Tentar logout do Supabase primeiro
      try {
        console.log('Fazendo logout do Supabase');
        const { error } = await supabase.auth.signOut();
        if (error) {
          console.error('Erro ao fazer logout do Supabase:', error);
          // Continuar para logout do Firebase
        } else {
          console.log('Logout do Supabase realizado com sucesso');
        }
      } catch (supabaseError) {
        console.error('Falha completa no logout do Supabase:', supabaseError);
        // Continuar para logout do Firebase
      }

      // Sempre fazer logout do Firebase também
      console.log('Fazendo logout do Firebase');
      await authSignOut();
      console.log('Logout realizado com sucesso');

      // Limpar cache do react-query e localStorage para evitar vazamento de dados entre sessões 
      queryClient.clear();

      // Preservar itens essenciais de configuração local
      const theme = localStorage.getItem('theme');
      const hasVisitedBefore = localStorage.getItem('hasVisitedBefore');

      localStorage.clear();

      // Restaurar itens de configuração da interface
      if (theme) localStorage.setItem('theme', theme);
      if (hasVisitedBefore) localStorage.setItem('hasVisitedBefore', hasVisitedBefore);

      navigate('/login');
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
      toast({
        title: "Erro ao desconectar",
        description: "Ocorreu um erro ao tentar desconectar.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    try {
      console.log('Solicitando redefinição de senha para:', email);

      // Tentar com Supabase primeiro
      try {
        console.log('Tentando redefinir senha com Supabase para:', email);
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + '/reset-password'
        });

        if (error) {
          console.error('Erro ao redefinir senha com Supabase:', error);
          // Continuar para tentativa com Firebase
        } else {
          console.log('Email de redefinição enviado com sucesso via Supabase');
          toast({
            title: "Email enviado",
            description: "Instruções para redefinir sua senha foram enviadas para seu email."
          });
          return;
        }
      } catch (supabaseError) {
        console.error('Falha completa na redefinição de senha com Supabase:', supabaseError);
        // Continuar para tentativa com Firebase
      }

      // Fallback para Firebase
      await authResetPassword(email);
      console.log('Email de redefinição enviado com sucesso via Firebase');
      toast({
        title: "Email enviado",
        description: "Instruções para redefinir sua senha foram enviadas para seu email."
      });
    } catch (error) {
      console.error('Erro ao solicitar redefinição de senha:', error);
      toast({
        title: "Erro na redefinição",
        description: "Não foi possível enviar o email de redefinição. Verifique o endereço e tente novamente.",
        variant: "destructive"
      });
    }
  };

  const verifyUserCredentials = async (email: string, password: string) => {
    console.log('Verificando credenciais para:', email);

    // Tentar verificar no Supabase primeiro
    try {
      console.log('Tentando verificar credenciais no Supabase para:', email);
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        console.error('Erro na verificação de credenciais com Supabase:', error);
        // Não retornar aqui, tentar verificar no Firebase em seguida
      } else if (data.user) {
        console.log('Credenciais válidas no Supabase para:', email);
        return { valid: true, message: 'Credenciais válidas' };
      }
    } catch (supabaseError) {
      console.error('Falha completa na verificação de credenciais com Supabase:', supabaseError);
      // Continuar para tentativa com Firebase
    }

    // Fallback para Firebase
    return await verifyCredentials(email, password);
  };

  // Atualiza nome e/ou foto do perfil do usuário logado
  const handleUpdateProfile = async (data: { nome?: string; foto_url?: string | null }): Promise<{ success: boolean; error?: string }> => {
    const userId = user?.uid || (user as any)?.id;
    if (!userId) {
      return { success: false, error: 'Usuário não autenticado.' };
    }

    try {
      // Atualizar nome, se fornecido
      if (data.nome !== undefined) {
        const nameResult = await updateProfileName(userId, data.nome);
        if (!nameResult.success) return nameResult;
      }

      // Atualizar foto, se fornecida
      if (data.foto_url !== undefined) {
        const photoResult = await updateProfilePhoto(userId, data.foto_url);
        if (!photoResult.success) return photoResult;
      }

      // Re-buscar perfil atualizado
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
    const userId = user?.uid || (user as any)?.id;
    if (userId) {
      await fetchProfile(userId);
    }
  };

  const value = {
    user,
    profile,
    signUp,
    signIn,
    signInWithGoogle: handleGoogleSignIn,
    signOut: handleSignOut,
    resetPassword: handleResetPassword,
    verifyUserCredentials,
    updateProfile: handleUpdateProfile,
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
