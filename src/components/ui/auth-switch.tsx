import { useEffect, useRef, type ReactNode } from 'react';
import './auth-switch.css';

export type AuthMode = 'login' | 'signup';

interface AuthSwitchProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  signIn: ReactNode;
  signUp: ReactNode;
}

/** Só a moldura animada: os dois formulários vêm prontos de quem usa. */
export default function AuthSwitch({ mode, onModeChange, signIn, signUp }: AuthSwitchProps) {
  const isSignUp = mode === 'signup';
  const signInTitle = useRef<HTMLHeadingElement>(null);
  const signUpTitle = useRef<HTMLHeadingElement>(null);
  const previousMode = useRef(mode);

  // O botão clicado some junto com o painel: leva o foco para o título do formulário que entrou.
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    (isSignUp ? signUpTitle : signInTitle).current?.focus({ preventScroll: true });
  }, [mode, isSignUp]);

  return (
    <div className="auth-switch" data-mode={mode}>
      <div className="auth-switch__panel auth-switch__panel--left" data-active={!isSignUp}>
        <h2>Novo por aqui?</h2>
        <p>Crie sua conta e decida o que fazer agora, agendar, delegar ou eliminar.</p>
        <button type="button" className="auth-switch__btn auth-switch__btn--ghost" onClick={() => onModeChange('signup')}>
          Criar conta
        </button>
      </div>

      <div className="auth-switch__panel auth-switch__panel--right" data-active={isSignUp}>
        <h2>Já tem conta?</h2>
        <p>Entre para continuar organizando suas prioridades.</p>
        <button type="button" className="auth-switch__btn auth-switch__btn--ghost" onClick={() => onModeChange('login')}>
          Entrar
        </button>
      </div>

      <div className="auth-switch__forms">
        <div className="auth-switch__form" data-active={!isSignUp}>
          <h1 ref={signInTitle} tabIndex={-1} className="auth-switch__title">Entrar</h1>
          {signIn}
        </div>
        <div className="auth-switch__form" data-active={isSignUp}>
          <h1 ref={signUpTitle} tabIndex={-1} className="auth-switch__title">Criar conta</h1>
          {signUp}
        </div>
      </div>
    </div>
  );
}
