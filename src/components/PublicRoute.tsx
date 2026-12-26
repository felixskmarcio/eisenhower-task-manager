import { useRef } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLoading } from '@/contexts/LoadingContext';
import LoadingScreen from './LoadingScreen';

interface PublicRouteProps {
  children: React.ReactNode;
  allowAuthenticated?: boolean;
}

export const PublicRoute: React.FC<PublicRouteProps> = ({ children, allowAuthenticated = false }) => {
  const { user, loading: authLoading } = useAuth();
  const { isLoading } = useLoading();
  const location = useLocation();
  
  const sessionChecked = useRef(false);
  if (!authLoading) sessionChecked.current = true;

  // Tela de carregamento só ao checar a sessão ou já entrando. Durante o envio do login ou
  // cadastro a página fica montada; desmontá-la apagava os campos e a mensagem de erro.
  if (authLoading && (!sessionChecked.current || user)) {
    return <LoadingScreen />;
  }

  if (user && !allowAuthenticated) {
    const from = location.state?.from || '/dashboard';
    return <Navigate to={from} replace />;
  }

  return <>{children}</>;
};
