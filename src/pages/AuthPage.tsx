import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useForm, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { ArrowLeft, Loader2, AlertTriangle, Lock, Mail, User, type LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../components/ui/form';
import { toast } from '../hooks/use-toast';
import AuthSwitch, { type AuthMode } from '../components/ui/auth-switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { renderGoogleButton } from '../services/googleIdentity';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist/600.css';
import '@/styles/op-light.css';
import '@/styles/adapt.css';

const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Informe a senha')
});

const signupSchema = z.object({
  nome: z.string().trim().min(3, 'Mínimo de 3 caracteres').max(120, 'Máximo de 120 caracteres'),
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Mínimo de 8 caracteres').max(128, 'Máximo de 128 caracteres'),
  confirmPassword: z.string().min(1, 'Repita a senha')
}).refine(data => data.password === data.confirmPassword, {
  path: ['confirmPassword'],
  message: 'As senhas não conferem'
});

type LoginFormValues = z.infer<typeof loginSchema>;
type SignupFormValues = z.infer<typeof signupSchema>;

interface AuthFieldProps<T extends FieldValues> extends Omit<React.ComponentProps<typeof Input>, 'name'> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  icon: LucideIcon;
}

function AuthField<T extends FieldValues>({ control, name, label, icon: Icon, ...inputProps }: AuthFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="auth-switch__item space-y-0">
          <FormLabel className="sr-only">{label}</FormLabel>
          <div className="auth-switch__field">
            <Icon aria-hidden="true" />
            <FormControl>
              <Input placeholder={label} className="auth-switch__input focus-visible:ring-0 focus-visible:ring-offset-0" {...inputProps} {...field} />
            </FormControl>
          </div>
          <FormMessage className="auth-switch__error" />
        </FormItem>
      )}
    />
  );
}

const AuthPage: React.FC = () => {
  const { signIn, signUp, signInWithGoogle, loading } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [loginError, setLoginError] = useState<{ email: string, code?: string, message?: string } | null>(null);
  const location = useLocation();

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' }
  });

  const signupForm = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { nome: '', email: '', password: '', confirmPassword: '' }
  });

  useEffect(() => {
    const state = location.state as { activateSignup?: boolean; defaultValues?: { email?: string } } | null;
    if (state?.activateSignup) setMode('signup');
    // "Ir para login" do aviso de e-mail já cadastrado
    if (state?.defaultValues?.email) {
      setMode('login');
      loginForm.setValue('email', state.defaultValues.email);
    }
  }, [location, loginForm]);

  const onLoginSubmit = async (values: LoginFormValues) => {
    setLoginError(null);
    try {
      await signIn(values.email, values.password);
    } catch (err) {
      const error = err as Error & { code?: string };
      setLoginError({ email: values.email, code: error.code, message: error.message });
    }
  };

  const onSignupSubmit = async (values: SignupFormValues) => {
    await signUp(values.email, values.password, values.nome);
  };

  const signInWithGoogleRef = useRef(signInWithGoogle);
  signInWithGoogleRef.current = signInWithGoogle;

  // Botão oficial do Google (GIS): só ele abre a seleção de conta de forma confiável.
  // Há um em cada formulário; o que está oculto no celular mede 0, daí a largura estimada pela tela.
  const googleButtonRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    node.innerHTML = '';
    setGoogleLoading(false);
    renderGoogleButton(
      node,
      async (idToken) => {
        try {
          setGoogleLoading(true);
          await signInWithGoogleRef.current(idToken);
        } catch (error) {
          console.error(error);
          toast({
            title: 'Login com Google',
            description: error instanceof Error ? error.message : 'Não foi possível fazer login com o Google.',
            variant: 'destructive',
          });
        } finally {
          setGoogleLoading(false);
        }
      },
      { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'pt-BR', width: Math.min(320, Math.max(200, node.clientWidth || window.innerWidth - 80)) },
    ).catch((error) => {
      console.error(error);
      toast({
        title: 'Login com Google',
        description: error instanceof Error ? error.message : 'Não foi possível carregar o login do Google.',
        variant: 'destructive',
      });
    });
  }, []);

  const submitLabel = (text: string) =>
    loading ? <Loader2 className="w-5 h-5 animate-spin" aria-label="Carregando" /> : text;

  const googleSection = (
    <>
      <p className="auth-switch__social-text">ou continue com</p>
      <div className="auth-switch__google" aria-busy={googleLoading}>
        <div ref={googleButtonRef} className="auth-switch__google-slot" />
        {googleLoading && <Loader2 className="w-4 h-4 animate-spin auth-switch__google-spin" />}
      </div>
    </>
  );

  return (
    <div className="op-auth-page op-light">
      <div className="op-auth-top">
        <Link to="/" className="op-auth-logo" aria-label="Task Eagle Eye">
          <svg width="26" height="22" viewBox="0 0 26 22" fill="url(#authLogo)" aria-hidden="true">
            <defs><linearGradient id="authLogo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4d898" /><stop offset="1" stopColor="#c8913f" /></linearGradient></defs>
            <path d="M2 21 L8 1 H12 L6 21Z" />
            <path d="M9 21 L15 1 H19 L13 21Z" />
            <path d="M16 21 L22 1 H26 L20 21Z" opacity=".8" />
          </svg>
          <span>Task Eagle Eye</span>
        </Link>
        <Link to="/" className="op-auth-back"><ArrowLeft className="w-4 h-4" /> Voltar</Link>
      </div>

      <div className="op-auth-main" role="main">
        <AuthSwitch
          mode={mode}
          onModeChange={setMode}
          signIn={
            <>
              <Form {...loginForm}>
                <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} noValidate>
                  {loginError && (
                    <div className="auth-switch__alert" role="alert">
                      <AlertTriangle className="w-4 h-4" />
                      <span>{loginError.message || 'Falha na autenticação'}</span>
                    </div>
                  )}
                  <AuthField control={loginForm.control} name="email" label="E-mail" icon={Mail} type="email" autoComplete="username" spellCheck={false} />
                  <AuthField control={loginForm.control} name="password" label="Senha" icon={Lock} type="password" autoComplete="current-password" />
                  <button type="button" className="auth-switch__link" onClick={() => setResetPasswordOpen(true)}>Esqueceu a senha?</button>
                  <button type="submit" className="auth-switch__btn" disabled={loading}>{submitLabel('Entrar')}</button>
                </form>
              </Form>
              {googleSection}
            </>
          }
          signUp={
            <>
              <Form {...signupForm}>
                <form onSubmit={signupForm.handleSubmit(onSignupSubmit)} noValidate>
                  <AuthField control={signupForm.control} name="nome" label="Nome completo" icon={User} autoComplete="name" />
                  <AuthField control={signupForm.control} name="email" label="E-mail" icon={Mail} type="email" autoComplete="username" spellCheck={false} />
                  <AuthField control={signupForm.control} name="password" label="Senha (mínimo 8 caracteres)" icon={Lock} type="password" autoComplete="new-password" />
                  <AuthField control={signupForm.control} name="confirmPassword" label="Confirmar senha" icon={Lock} type="password" autoComplete="new-password" />
                  <button type="submit" className="auth-switch__btn" disabled={loading}>{submitLabel('Criar conta')}</button>
                </form>
              </Form>
              {googleSection}
            </>
          }
        />
      </div>

      <Dialog open={resetPasswordOpen} onOpenChange={setResetPasswordOpen}>
        <DialogContent className="op-light sm:max-w-md bg-white border-[#e5e7eb] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="op-auth-dialog-t">Redefinir senha</DialogTitle>
            <DialogDescription className="op-auth-dialog-d">Por enquanto a recuperação por e-mail não está disponível. Peça a um administrador para redefinir sua senha.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" className="op-auth-submit op-auth-submit-sm" onClick={() => setResetPasswordOpen(false)}>Entendi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AuthPage;
