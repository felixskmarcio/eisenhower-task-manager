
import React, { lazy, Suspense } from 'react';
import { Toaster } from "./components/ui/sonner";
import { TooltipProvider } from "./components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { TagProvider } from "./contexts/TagContext";
import { AuthProvider } from "./contexts/AuthContext";
import { LoadingProvider } from "./contexts/LoadingContext";
import { PrivateRoute } from "./components/PrivateRoute";
import { AdminRoute } from "./components/AdminRoute";
import { PublicRoute } from "./components/PublicRoute";
// Cada tela vira um arquivo à parte: quem abre a landing ou o login não baixa o painel
// de administração, os gráficos nem a matriz.
const Layout = lazy(() => import("./components/Layout"));
const Index = lazy(() => import("./pages/Index.tsx"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ProductivityDashboard = lazy(() => import("./pages/ProductivityDashboard"));
const TagsPage = lazy(() => import("./pages/TagsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const Introduction = lazy(() => import("./pages/Introduction"));
const Landing = lazy(() => import("./pages/Landing"));

// Layout e tela são pedidos juntos: sem isto, a tela só seria pedida depois que o Layout chegasse.
const privatePages: Record<string, () => Promise<unknown>> = {
  '/dashboard': () => import("./pages/Index.tsx"),
  '/matrix': () => import("./pages/Index.tsx"),
  '/productivity': () => import("./pages/ProductivityDashboard"),
  '/tags': () => import("./pages/TagsPage"),
  '/config': () => import("./pages/SettingsPage"),
  '/admin': () => import("./pages/AdminPage"),
};
const startPath = window.location.pathname.replace(/\/+$/, '') || '/';
if (privatePages[startPath]) {
  void privatePages[startPath]();
  void import("./components/Layout");
}

// Enquanto o arquivo da tela chega (só na primeira vez de cada tela).
const RouteFallback = () => (
  <div className="fib-root fib-loading" role="status" aria-label="Carregando">
    <div className="fib-load-name">Task Eagle Eye</div>
  </div>
);

// Estas três vinham junto com o Layout, antes de index.css. Agora o Layout carrega sob demanda;
// importá-las aqui mantém a ordem da cascata (op-light e adapt dependem de vir antes).
import './styles/fibres.css';
import './styles/op-light.css';
import './styles/adapt.css';
import './styles/index.css';
import './styles/settings.css';
import './styles/profile.css';
import './styles/loading.css';

import ErrorBoundary from './components/ErrorBoundary';
import GlobalErrorHandler from './components/GlobalErrorHandler';
import LoadingScreen from './components/LoadingScreen';
import { useLoading } from './contexts/LoadingContext';
import { SmoothScrollProvider } from './components/providers/SmoothScrollProvider';

// Importante: criar o queryClient fora do componente para evitar problemas de renderização
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false
    }
  }
});

// Componente para renderizar a tela de carregamento com o conteúdo da aplicação
const AppContent = () => {
  const { isLoading } = useLoading();

  return (
    <>
      {isLoading && <LoadingScreen />}
      <AuthProvider>
        <TagProvider>
          <TooltipProvider>
            <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Rotas públicas */}
              <Route path="/login" element={
                <PublicRoute>
                  <AuthPage />
                </PublicRoute>
              } />
              <Route path="/introduction" element={
                <PublicRoute allowAuthenticated={true}>
                  <Layout>
                    <Introduction />
                  </Layout>
                </PublicRoute>
              } />

              {/* Nova Landing Page como rota raiz pública */}
              <Route path="/" element={
                <PublicRoute allowAuthenticated={false}>
                  <Landing />
                </PublicRoute>
              } />

              {/* Rotas privadas - requerem autenticação */}
              <Route path="/dashboard" element={
                <PrivateRoute>
                  <Layout>
                    <Index />
                  </Layout>
                </PrivateRoute>
              } />
              <Route path="/matrix" element={
                <PrivateRoute>
                  <Layout>
                    <Index />
                  </Layout>
                </PrivateRoute>
              } />
              <Route path="/productivity" element={
                <PrivateRoute>
                  <Layout>
                    <ProductivityDashboard />
                  </Layout>
                </PrivateRoute>
              } />
              <Route path="/tags" element={
                <PrivateRoute>
                  <Layout>
                    <TagsPage />
                  </Layout>
                </PrivateRoute>
              } />
              <Route path="/config" element={
                <PrivateRoute>
                  <Layout>
                    <SettingsPage />
                  </Layout>
                </PrivateRoute>
              } />
              <Route path="/admin" element={
                <AdminRoute>
                  <Layout>
                    <AdminPage />
                  </Layout>
                </AdminRoute>
              } />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>

            <Toaster />
            <GlobalErrorHandler />
          </TooltipProvider>
        </TagProvider>
      </AuthProvider>
    </>
  );
};

const App = () => (
  <ErrorBoundary>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <LoadingProvider>
            <SmoothScrollProvider>
              <AppContent />
            </SmoothScrollProvider>
          </LoadingProvider>
        </QueryClientProvider>
      </MotionConfig>
    </BrowserRouter>
  </ErrorBoundary>
);

export default App;
