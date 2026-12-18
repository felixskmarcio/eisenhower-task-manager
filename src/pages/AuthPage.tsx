import React, { useState, useEffect } from 'react';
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
import LoginErrorDisplay from '../components/LoginErrorDisplay';
import { GoogleIcon } from '../components/icons/GoogleIcon';
import { signInWithGooglePrompt } from '../services/googleIdentity';
import { FibreBackdrop } from '../components/landing/fibres/FibreBackdrop';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist/600.css';
import '@/styles/fibres.css';

const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Mínimo de 6 caracteres')
});

const signupSchema = z.object({
  nome: z.string().min(3, 'Mínimo de 3 caracteres'),
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Mínimo de 6 caracteres'),
  confirmPassword: z.string().min(6, 'Mínimo de 6 caracteres')
}).refine(data => data.password === data.confirmPassword, {
  path: ['confirmPassword'],
  message: 'As senhas não conferem'
});

const resetPasswordSchema = z.object({
  email: z.string().email('E-mail inválido')
});

type LoginFormValues = z.infer<typeof loginSchema>;
type SignupFormValues = z.infer<typeof signupSchema>;
type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

const AuthPage: React.FC = () => {
  const { signIn, signUp, signInWithGoogle, resetPassword, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [resetPasswordLoading, setResetPasswordLoading] = useState(false);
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

  const resetPasswordForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: '' }
  });

  useEffect(() => {
    const state = location.state as any;
    if (state?.activateSignup) setActiveTab('signup');
  }, [location]);

  const onLoginSubmit = async (values: LoginFormValues) => {
    setLoginError(null);
    try {
      await signIn(values.email, values.password);
    } catch (error: any) {
      setLoginError({ email: values.email, code: error.code, message: error.message });
    }
  };

  const onSignupSubmit = async (values: SignupFormValues) => {
    await signUp(values.email, values.password, values.nome);
  };

  const onResetPasswordSubmit = async (values: ResetPasswordFormValues) => {
    setResetPasswordLoading(true);
    try {
      await resetPassword(values.email);
      setResetPasswordOpen(false);
      resetPasswordForm.reset();
      toast({ title: "Link de recuperação enviado" });
    } catch (error) {
      toast({ title: "Erro ao enviar e-mail", variant: "destructive" });
    } finally {
      setResetPasswordLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setGoogleLoading(true);
      const idToken = await signInWithGooglePrompt();
      await signInWithGoogle(idToken);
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
  };

  return (
    <div className="fib-root fib-auth">
      <div id="fib-stage" className="fib-auth-stage">
        <FibreBackdrop />
        <div className="fib-auth-top">
          <Link to="/" className="fib-logo" aria-label="Task Eagle Eye">
            <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true">
              <defs><linearGradient id="fibLogoA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4d898" /><stop offset="1" stopColor="#c8913f" /></linearGradient></defs>
              <path d="M2 21 L8 1 H12 L6 21Z" fill="url(#fibLogoA)" />
              <path d="M9 21 L15 1 H19 L13 21Z" fill="url(#fibLogoA)" />
              <path d="M16 21 L22 1 H26 L20 21Z" fill="url(#fibLogoA)" opacity=".8" />
            </svg>
            <span>Task Eagle Eye</span>
          </Link>
          <Link to="/" className="fib-back"><ArrowLeft className="w-4 h-4" /> Voltar</Link>
        </div>

        <div className="fib-auth-card">
          <div className="fib-eyebrow"><i /><span>{activeTab === 'login' ? 'Acesso' : 'Novo perfil'}</span></div>
          <h1>{activeTab === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}</h1>
          <p className="fib-auth-sub">
            {activeTab === 'login' ? 'Entre para continuar organizando suas prioridades.' : 'Comece a decidir o que fazer agora, agendar, delegar ou eliminar.'}
          </p>

          <div className="fib-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={activeTab === 'login'} className={activeTab === 'login' ? 'on' : ''} onClick={() => setActiveTab('login')}>Entrar</button>
            <button type="button" role="tab" aria-selected={activeTab === 'signup'} className={activeTab === 'signup' ? 'on' : ''} onClick={() => setActiveTab('signup')}>Criar conta</button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
              {loginError && (
                <div className="fib-alert" role="alert">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{loginError.message || 'Falha na autenticação'}</span>
                </div>
              )}
              <Form {...(activeTab === 'login' ? loginForm : signupForm)}>
                <form onSubmit={activeTab === 'login' ? loginForm.handleSubmit(onLoginSubmit) : signupForm.handleSubmit(onSignupSubmit)} className="fib-form">
                  {activeTab === 'signup' && (
                  <FormField
                    control={signupForm.control}
                    name="nome"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="fib-label">Nome completo</FormLabel>
                        <FormControl>
                          <Input placeholder="Seu nome" className="fib-input" {...field} />
                        </FormControl>
                        <FormMessage className="fib-err" />
                      </FormItem>
                    )}
                  />
                  )}
                  <FormField
                    control={activeTab === 'login' ? loginForm.control : signupForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="fib-label">E-mail</FormLabel>
                        <FormControl>
                          <Input placeholder="voce@exemplo.com" className="fib-input" {...field} />
                        </FormControl>
                        <FormMessage className="fib-err" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={activeTab === 'login' ? loginForm.control : signupForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="fib-label">Senha</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="••••••••" className="fib-input" {...field} />
                        </FormControl>
                        {activeTab === 'login' && (
                          <button type="button" className="fib-link" onClick={() => setResetPasswordOpen(true)}>Esqueceu a senha?</button>
                        )}
                        <FormMessage className="fib-err" />
                      </FormItem>
                    )}
                  />
                  {activeTab === 'signup' && (
                  <FormField
                    control={signupForm.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="fib-label">Confirmar senha</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="••••••••" className="fib-input" {...field} />
                        </FormControl>
                        <FormMessage className="fib-err" />
                      </FormItem>
                    )}
                  />
                  )}
                  <Button type="submit" className="fib-submit" disabled={loading}>
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                      <>
                        <span>{activeTab === 'login' ? 'Entrar' : 'Criar conta'}</span>
                        <b><ArrowRight className="w-4 h-4" /></b>
                      </>
                    )}
                  </Button>
                </form>
              </Form>

              <div className="fib-or"><span>ou</span></div>

              <Button type="button" variant="outline" className="fib-google" onClick={handleGoogleLogin} disabled={googleLoading}>
                {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span className="fib-g"><GoogleIcon className="h-4 w-4" /></span>}
                <span>Continuar com Google</span>
              </Button>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <Dialog open={resetPasswordOpen} onOpenChange={setResetPasswordOpen}>
        <DialogContent className="fib-dialog sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="fib-dialog-t">Redefinir senha</DialogTitle>
            <DialogDescription className="fib-dialog-d">Informe seu e-mail para receber o link de redefinição.</DialogDescription>
          </DialogHeader>
          <Form {...resetPasswordForm}>
            <form onSubmit={resetPasswordForm.handleSubmit(onResetPasswordSubmit)} className="space-y-4 py-4">
              <FormField
                control={resetPasswordForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormControl><Input placeholder="voce@exemplo.com" className="fib-input" {...field} /></FormControl>
                    <FormMessage className="fib-err" />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="ghost" className="fib-ghost" onClick={() => setResetPasswordOpen(false)}>Cancelar</Button>
                <Button type="submit" className="fib-submit fib-submit-sm" disabled={resetPasswordLoading}>Enviar link</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AuthPage;
