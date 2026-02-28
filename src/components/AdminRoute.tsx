import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import LoadingScreen from './LoadingScreen';
import { toast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';
import { supabaseAdmin } from '@/integrations/supabase/client';

interface AdminRouteProps {
    children: React.ReactNode;
}

// Rota protegida: somente usuários com role ADM (ROOT) podem acessar
export const AdminRoute: React.FC<AdminRouteProps> = ({ children }) => {
    const { user, profile, loading: authLoading } = useAuth();
    const location = useLocation();
    const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
    const [checking, setChecking] = useState(true);

    useEffect(() => {
        const checkAdminRole = async () => {
            if (!user) {
                setChecking(false);
                return;
            }

            // Verificar role do perfil já carregado no contexto
            if (profile?.role === 'ADM') {
                setIsAdmin(true);
                setChecking(false);
                return;
            }

            // Fallback: buscar do banco de dados direto
            try {
                const userId = (user as any)?.uid || (user as any)?.id;
                if (userId) {
                    const { data } = await supabaseAdmin
                        .from('profiles')
                        .select('role')
                        .eq('id', userId)
                        .single();

                    if (data?.role === 'ADM') {
                        setIsAdmin(true);
                        setChecking(false);
                        return;
                    }
                }
            } catch (error) {
                console.error('Erro ao verificar permissão de admin:', error);
            }

            setIsAdmin(false);
            setChecking(false);
        };

        checkAdminRole();
    }, [user, profile]);

    // Carregando autenticação
    if (authLoading || checking) {
        return <LoadingScreen />;
    }

    // Sem usuário logado
    if (!user) {
        return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }

    // Usuário não é ADM
    if (!isAdmin) {
        toast({
            title: 'Acesso Negado',
            description: 'Somente administradores (ROOT) podem acessar esta área.',
            variant: 'destructive',
        });
        return <Navigate to="/dashboard" replace />;
    }

    return <>{children}</>;
};
