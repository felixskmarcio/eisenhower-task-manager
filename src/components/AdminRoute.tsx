import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import LoadingScreen from './LoadingScreen';
import { toast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';
import { getUserRole } from '@/services/authorization';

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
        let cancelled = false;
        // Sem isto, uma segunda execução deste efeito (ex.: `user` chega depois de `profile`
        // ainda nulo) herda `checking = false` da execução anterior. Nesse intervalo o
        // componente renderiza com `isAdmin` ainda `null` (== falso) e manda para /dashboard
        // antes da checagem assíncrona terminar, mesmo quando o usuário é ADM de verdade.
        setChecking(true);

        const checkAdminRole = async () => {
            if (!user) {
                if (!cancelled) setChecking(false);
                return;
            }

            // Verificar role do perfil já carregado no contexto
            if (profile?.role === 'ADM') {
                if (!cancelled) {
                    setIsAdmin(true);
                    setChecking(false);
                }
                return;
            }

            // Fallback: buscar do banco de dados direto
            try {
                const userId = user?.id;
                if (userId) {
                    const role = await getUserRole(userId);

                    if (role === 'ADM') {
                        if (!cancelled) {
                            setIsAdmin(true);
                            setChecking(false);
                        }
                        return;
                    }
                }
            } catch (error) {
                console.error('Erro ao verificar permissão de admin:', error);
            }

            if (!cancelled) {
                setIsAdmin(false);
                setChecking(false);
            }
        };

        checkAdminRole();
        return () => {
            cancelled = true;
        };
    }, [user, profile]);

    const denied = !authLoading && !checking && !!user && !isAdmin;
    useEffect(() => {
        if (!denied) return;
        toast({
            title: 'Acesso Negado',
            description: 'Somente administradores (ROOT) podem acessar esta área.',
            variant: 'destructive',
        });
    }, [denied]);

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
        return <Navigate to="/dashboard" replace />;
    }

    return <>{children}</>;
};
