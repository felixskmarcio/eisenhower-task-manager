import React from 'react';
import { Settings, Home, BarChart2, Tag, LogOut, InfoIcon, PlayCircle, Shield } from "lucide-react";
import { useLocation, NavLink } from "react-router-dom";
import { AnimatedNavigationTabs } from "@/components/ui/animated-navigation-tabs";
import { useAuth } from '@/contexts/AuthContext';
import NavigationLink from './NavigationLink';
import { useOnline } from '@/hooks/use-online';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist/600.css';
import '@/styles/fibres.css';
import '@/styles/op-light.css';
import '@/styles/adapt.css';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout = ({
  children
}: LayoutProps) => {
  const location = useLocation();
  const online = useOnline();
  const {
    signOut,
    user,
    profile
  } = useAuth();

  // Shell claro em todas as telas logadas; só a Introdução (pública) segue escura.
  const isLightShell = location.pathname !== '/introduction';

  // Verifica se o usuário é ADM (ROOT)
  const isAdmin = profile?.role === 'ADM';

  // Define items para o menu AnimatedNavigationTabs
  const navItems = [{
    id: 1,
    tile: "Matriz",
    url: "/dashboard",
    icon: Home
  }, {
    id: 2,
    tile: "Produtividade",
    url: "/productivity",
    icon: BarChart2
  }, {
    id: 3,
    tile: "Tags",
    url: "/tags",
    icon: Tag
  }, {
    id: 4,
    tile: "Configurações",
    url: "/config",
    icon: Settings
  },
  // Mostra o item Admin apenas para usuários ROOT (ADM)
  ...(isAdmin ? [{
    id: 5,
    tile: "Admin",
    url: "/admin",
    icon: Shield
  }] : [])
  ];

  // Items públicos
  const publicItems = [{
    id: 101,
    tile: "Início",
    url: "/",
    icon: Home
  }, {
    id: 102,
    tile: "Introdução",
    url: "/introduction",
    icon: InfoIcon
  }, {
    id: 103,
    tile: "Demonstração",
    url: "/demo",
    icon: PlayCircle
  }];

  return (
    <div className={isLightShell
      ? "min-h-screen flex flex-col bg-[#f7f8fa] text-[#0f172a] font-sans selection:bg-[#4f46e5] selection:text-white"
      : "min-h-screen flex flex-col bg-[#0e0904] text-[#f5f4f7] font-sans selection:bg-[#e7bd64] selection:text-[#1b1206]"}>
      <header className={`${isLightShell ? 'op-shell-header' : 'fib-shell-header'} w-full sticky top-0 z-50`}>
        <div className="container mx-auto">
          <div className="flex items-center justify-between h-16 px-4">
            <NavigationLink to={user ? "/dashboard" : "/"} className={isLightShell ? 'op-shell-logo' : 'fib-shell-logo'} showLoadingScreen={true}>
              <svg width="24" height="20" viewBox="0 0 26 22" aria-hidden="true">
                <defs>
                  <linearGradient id="fibLogoShell" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor={isLightShell ? '#818cf8' : '#f4d898'} />
                    <stop offset="1" stopColor={isLightShell ? '#4f46e5' : '#c8913f'} />
                  </linearGradient>
                </defs>
                <path d="M2 21 L8 1 H12 L6 21Z" fill="url(#fibLogoShell)" />
                <path d="M9 21 L15 1 H19 L13 21Z" fill="url(#fibLogoShell)" />
                <path d="M16 21 L22 1 H26 L20 21Z" fill="url(#fibLogoShell)" opacity=".8" />
              </svg>
              <span>Task Eagle Eye</span>
            </NavigationLink>

            <div className="flex items-center gap-4">
              {user ? (
                <>
                  <div className="hidden lg:block">
                    <AnimatedNavigationTabs items={navItems} />
                  </div>

                  <div className={`flex items-center gap-3 pl-3 border-l ml-2 ${isLightShell ? 'border-[#e5e7eb]' : 'border-[rgba(231,189,100,0.16)]'}`}>
                    <div className={`${isLightShell ? 'op-shell-pill' : 'fib-shell-pill'} hidden sm:flex lg:hidden xl:flex`}>
                      <i style={online ? undefined : { background: '#dc2626' }} />
                      <span role="status">{online ? 'Online' : 'Sem conexão'}</span>
                    </div>

                    <button onClick={signOut} className={isLightShell ? 'op-shell-cta' : 'fib-shell-cta'}>
                      <LogOut className="h-4 w-4" />
                      Sair
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="hidden md:block">
                    <AnimatedNavigationTabs items={publicItems} />
                  </div>
                  <NavigationLink
                    to="/login"
                    className={isLightShell ? 'op-shell-cta op-shell-cta-primary' : 'fib-shell-cta fib-shell-cta-primary'}
                    showLoadingScreen={true}
                  >
                    Entrar
                  </NavigationLink>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {user && !online && (
        <p role="status" className="bg-[#fef2f2] px-4 py-2 text-center text-sm text-[#991b1b] sm:hidden">
          Sem conexão. Alterações feitas agora não serão salvas.
        </p>
      )}

      <main className={`flex-1 container mx-auto px-4 py-8 mb-16 relative z-10 ${isLightShell ? 'op-light op-light-main' : ''} ${user ? 'op-has-tabbar' : ''}`}>
        {children}
      </main>

      {user && (
        <nav className="op-tabbar" aria-label="Navegação principal">
          {navItems.map(({ id, tile, url, icon: Icon }) => (
            <NavLink key={id} to={url}>
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{tile}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
};

export default Layout;
