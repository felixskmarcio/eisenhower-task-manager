import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { ArrowLeft, ArrowRight, Loader2, AlertTriangle } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../components/ui/form';
import { toast } from '../hooks/use-toast';
import { motion, AnimatePresence } from 'framer-motion';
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

const AuthPage: React.FC = () => {
  const { signIn, signUp, signInWithGoogle, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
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
    const state = location.state as { activateSignup?: boolean } | null;
    if (state?.activateSignup) setActiveTab('signup');
  }, [location]);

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
  // Callback ref porque o contêiner é remontado a cada troca de aba.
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
      { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'pt-BR', width: Math.min(360, Math.max(240, node.clientWidth || 320)) },
    ).catch((error) => {
      console.error(error);
      toast({
        title: 'Login com Google',
        description: error instanceof Error ? error.message : 'Não foi possível carregar o login do Google.',
        variant: 'destructive',
      });
    });
  }, []);

  return (
    <div className="op-auth-page op-light">
      <div className="op-auth-top">
        <Link to="/" className="op-auth-logo" aria-label="Task Eagle Eye">
          <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true">
            <defs><linearGradient id="opLogoA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#818cf8" /><stop offset="1" stopColor="#4f46e5" /></linearGradient></defs>
            <path d="M2 21 L8 1 H12 L6 21Z" fill="url(#opLogoA)" />
            <path d="M9 21 L15 1 H19 L13 21Z" fill="url(#opLogoA)" />
            <path d="M16 21 L22 1 H26 L20 21Z" fill="url(#opLogoA)" opacity=".8" />
          </svg>
          <span>Task Eagle Eye</span>
        </Link>
        <Link to="/" className="op-auth-back"><ArrowLeft className="w-4 h-4" /> Voltar</Link>
      </div>

      <div className="op-auth-main" role="main">
        <div className="op-auth-card">
          <h1>{activeTab === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}</h1>
          <p className="op-auth-sub">
            {activeTab === 'login' ? 'Entre para continuar organizando suas prioridades.' : 'Comece a decidir o que fazer agora, agendar, delegar ou eliminar.'}
          </p>

          <div className="op-auth-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={activeTab === 'login'} className={activeTab === 'login' ? 'on' : ''} onClick={() => setActiveTab('login')}>Entrar</button>
            <button type="button" role="tab" aria-selected={activeTab === 'signup'} className={activeTab === 'signup' ? 'on' : ''} onClick={() => setActiveTab('signup')}>Criar conta</button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
              {loginError && (
                <div className="op-auth-alert" role="alert">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{loginError.message || 'Falha na autenticação'}</span>
                </div>
              )}
              <Form {...(activeTab === 'login' ? loginForm : signupForm)}>
                <form onSubmit={activeTab === 'login' ? loginForm.handleSubmit(onLoginSubmit) : signupForm.handleSubmit(onSignupSubmit)} className="op-auth-form">
                  {activeTab === 'signup' && (
                  <FormField
                    control={signupForm.control}
                    name="nome"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="op-auth-label">Nome completo</FormLabel>
                        <FormControl>
                          <Input placeholder="Seu nome" className="op-auth-input" {...field} />
                        </FormControl>
                        <FormMessage className="op-auth-err" />
                      </FormItem>
                    )}
                  />
                  )}
                  <FormField
                    control={activeTab === 'login' ? loginForm.control : signupForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="op-auth-label">E-mail</FormLabel>
                        <FormControl>
                          <Input placeholder="voce@exemplo.com" className="op-auth-input" {...field} />
                        </FormControl>
                        <FormMessage className="op-auth-err" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={activeTab === 'login' ? loginForm.control : signupForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="op-auth-label">Senha</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="••••••••" className="op-auth-input" {...field} />
                        </FormControl>
                        {activeTab === 'login' && (
                          <button type="button" className="op-auth-link" onClick={() => setResetPasswordOpen(true)}>Esqueceu a senha?</button>
                        )}
                        <FormMessage className="op-auth-err" />
                      </FormItem>
                    )}
                  />
                  {activeTab === 'signup' && (
                  <FormField
                    control={signupForm.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="op-auth-label">Confirmar senha</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="••••••••" className="op-auth-input" {...field} />
                        </FormControl>
                        <FormMessage className="op-auth-err" />
                      </FormItem>
                    )}
                  />
                  )}
                  <Button type="submit" className="op-auth-submit" disabled={loading}>
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                      <>
                        <span>{activeTab === 'login' ? 'Entrar' : 'Criar conta'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </Button>
                </form>
              </Form>

              <div className="op-auth-or"><span>ou</span></div>

              <div className="op-auth-google-wrap" aria-busy={googleLoading}>
                <div ref={googleButtonRef} className="op-auth-google-btn" />
                {googleLoading && <Loader2 className="w-4 h-4 animate-spin op-auth-google-spin" />}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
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
