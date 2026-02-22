import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, Phone, MapPin, Github, Linkedin, Twitter, Send, Terminal, ShieldCheck, Database, LayoutGrid, Zap, Target, Clock, Star, Users, TrendingUp } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import { SlideTabs } from '../components/ui/slide-tabs';
import { HeroBackground } from '../components/ui/hero-background';
import SmokeCard from '../components/ui/smoke-card';
import { AnimatedEisenhowerIcon } from '../components/ui/animated-eisenhower-icon';

const Landing = () => {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNavItem, setActiveNavItem] = useState<string>("Como Funciona");

  const menuItems = [
    { icon: Target, label: "Como Funciona", href: "#how-it-works", gradient: "radial-gradient(circle, rgba(130,81,238,0.15) 0%, rgba(130,81,238,0.06) 50%, rgba(130,81,238,0) 100%)", iconColor: "text-[#8251EE]" },
    { icon: LayoutGrid, label: "Módulos", href: "#features", gradient: "radial-gradient(circle, rgba(204,255,0,0.15) 0%, rgba(204,255,0,0.06) 50%, rgba(204,255,0,0) 100%)", iconColor: "text-[#ccff00]" },
    { icon: Star, label: "Relatórios", href: "#testimonials", gradient: "radial-gradient(circle, rgba(130,81,238,0.15) 0%, rgba(130,81,238,0.06) 50%, rgba(130,81,238,0) 100%)", iconColor: "text-[#8251EE]" },
    { icon: Mail, label: "Contato", href: "#contact", gradient: "radial-gradient(circle, rgba(204,255,0,0.15) 0%, rgba(204,255,0,0.06) 50%, rgba(204,255,0,0) 100%)", iconColor: "text-[#ccff00]" }
  ];

  const handleMenuClick = (label: string) => {
    setActiveNavItem(label);
    const idMap: Record<string, string> = { "Como Funciona": "how-it-works", "Módulos": "features", "Relatórios": "testimonials", "Contato": "contact" };
    const targetId = idMap[label];
    if (targetId) {
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      setSubmitStatus('success');
      setFormData({ name: '', email: '', message: '' });
    } catch (error) {
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setSubmitStatus('idle'), 3000);
    }
  };

  const smoothScroll = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setMobileMenuOpen(false);
  };

  const features = [
    {
      icon: <LayoutGrid className="w-6 h-6" />,
      title: "Matriz Tática Interativa",
      desc: "Visualização em quatro quadrantes para tomada de decisão imediata sobre prioridades.",
      detail: "Organize tarefas por urgência com drag & drop."
    },
    {
      icon: <ShieldCheck className="w-6 h-6" />,
      title: "Autenticação Segura",
      desc: "Proteção de dados avançada e login via provedores confiáveis integrados.",
      detail: "Firebase Auth com suporte a múltiplos provedores."
    },
    {
      icon: <Database className="w-6 h-6" />,
      title: "Sync em Nuvem",
      desc: "Persistência de dados em tempo real em todas as sessões e dispositivos.",
      detail: "Sincronização instantânea baseada no Supabase."
    }
  ];

  const stats = [
    { value: "4", label: "Quadrantes de Foco", icon: <Target className="w-5 h-5" /> },
    { value: "∞", label: "Tarefas Sincronizadas", icon: <Zap className="w-5 h-5" /> },
    { value: "24/7", label: "Acesso Contínuo", icon: <Clock className="w-5 h-5" /> },
    { value: "100%", label: "Segurança de Dados", icon: <ShieldCheck className="w-5 h-5" /> }
  ];

  const testimonials = [
    { quote: "O Eisenhower.SYS transformou minha rotina. Consigo priorizar tarefas em segundos!", author: "Ana Silva", role: "Gerente de Projetos" },
    { quote: "Interface incrível e funcionalidades poderosas. Recomendo para toda equipe.", author: "Carlos Santos", role: "Desenvolvedor" },
    { quote: "Finalmente um gerenciador que entende a Matriz de Eisenhower de verdade.", author: "Marina Costa", role: "Product Owner" }
  ];

  const steps = [
    { number: "01", title: "Capture", desc: "Adicione todas as suas tarefas rapidamente.", icon: <Send className="w-6 h-6" /> },
    { number: "02", title: "Classifique", desc: "Categorize por urgência e importância.", icon: <LayoutGrid className="w-6 h-6" /> },
    { number: "03", title: "Execute", desc: "Foque no que importa com prioridades claras.", icon: <Zap className="w-6 h-6" /> }
  ];

  const glassCard = "bg-white/5 border border-white/10 backdrop-blur-md rounded-2xl shadow-xl hover:bg-white/10 transition-all duration-300";

  return (
    <main className="min-h-screen bg-[#0B0F1A] text-white font-sans relative overflow-x-hidden selection:bg-[#7C3AED] selection:text-white scroll-smooth flex flex-col">

      <header className="fixed top-6 left-1/2 -translate-x-1/2 w-[95%] max-w-5xl z-50 flex flex-col items-center gap-4 transition-all pointer-events-none">
        <div className="pointer-events-auto h-14 md:h-16 px-4 md:px-8 flex items-center justify-between w-full">
          <div className="flex items-center gap-3 hover:opacity-90 transition-opacity cursor-pointer">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8251EE] to-[#ccff00] flex items-center justify-center shadow-lg shadow-[#8251EE]/20">
              <AnimatedEisenhowerIcon className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold tracking-tight text-white text-lg font-display hidden sm:inline-block">
              EISENHOWER<span className="text-[#8251EE] opacity-80">.SYS</span>
            </span>
          </div>

          <div className="hidden lg:flex items-center">
            <SlideTabs
              items={menuItems}
              activeItem={activeNavItem}
              onItemClick={handleMenuClick}
            />
          </div>

          <div className="hidden lg:flex items-center gap-4">
            <Link to="/login">
              <Button className="rounded-full bg-white/5 text-zinc-100 hover:text-white border border-[rgba(255,255,255,0.12)] hover:border-[rgba(255,255,255,0.2)] shadow-[0_2px_10px_rgba(0,0,0,0.1)] hover:shadow-[0_4px_20px_rgba(255,255,255,0.08)] transition-all duration-300 px-6 font-medium text-sm backdrop-blur-sm h-9">
                INICIAR SESSÃO <ArrowRight className="w-4 h-4 ml-2 opacity-70" />
              </Button>
            </Link>
          </div>

          <button
            className="lg:hidden flex flex-col gap-1.5 p-2 focus:outline-none ml-auto"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <span className={`block w-6 h-[2px] bg-white transition-transform ${mobileMenuOpen ? 'rotate-45 translate-y-2' : ''}`} />
            <span className={`block w-6 h-[2px] bg-white transition-opacity ${mobileMenuOpen ? 'opacity-0' : ''}`} />
            <span className={`block w-6 h-[2px] bg-white transition-transform ${mobileMenuOpen ? '-rotate-45 -translate-y-2' : ''}`} />
          </button>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden w-full pointer-events-auto bg-[#121214]/90 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 flex flex-col gap-2">
                <a href="#how-it-works" onClick={(e) => smoothScroll(e, 'how-it-works')} className="text-sm font-medium text-zinc-300 py-3 border-b border-white/5">Como Funciona</a>
                <a href="#features" onClick={(e) => smoothScroll(e, 'features')} className="text-sm font-medium text-zinc-300 py-3 border-b border-white/5">Módulos</a>
                <a href="#testimonials" onClick={(e) => smoothScroll(e, 'testimonials')} className="text-sm font-medium text-zinc-300 py-3 border-b border-white/5">Relatórios</a>
                <a href="#contact" onClick={(e) => smoothScroll(e, 'contact')} className="text-sm font-medium text-zinc-300 py-3 border-b border-white/5">Contato</a>
                <Link to="/login" className="mt-4">
                  <Button className="w-full rounded-xl bg-[#8251EE] text-white font-medium hover:bg-[#9366F5] py-6 shadow-lg shadow-[#8251EE]/20 transition-all border-none">
                    INICIAR SESSÃO <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <section className="relative min-h-[100vh] pt-32 pb-20 flex flex-col justify-center items-center text-center px-4 overflow-hidden">
        {/* Refined 3D Background with Loading State */}
        <HeroBackground />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="relative z-10 max-w-4xl mx-auto flex flex-col items-center gap-6 mt-16"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-zinc-300 mb-4 backdrop-blur-md shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#ccff00] animate-pulse" /> Operacional e Otimizado
          </div>

          <h1 className="text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight text-white font-display leading-[1.1] mb-2 drop-shadow-md">
            Domine as Suas <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8251EE] via-[#A855F7] to-[#ccff00]">Ações Prioritárias</span>
          </h1>

          <p className="text-base md:text-lg text-zinc-400 max-w-2xl font-light mb-8">
            Matriz de Eisenhower digital para organizar, priorizar e executar o que realmente importa.
            Uma UI focada em clareza para eliminar o ruído da sua rotina.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            <Link to="/login" className="w-full sm:w-auto">
              <Button className="w-full sm:w-auto h-14 px-8 bg-[#8251EE] hover:bg-[#9366F5] text-white rounded-xl shadow-lg shadow-[#8251EE]/25 transition-all outline-none font-medium">
                Começar Agora <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <a href="#features" onClick={(e) => smoothScroll(e, 'features')} className="w-full sm:w-auto">
              <Button variant="outline" className="w-full sm:w-auto h-14 px-8 rounded-xl bg-white/5 border-white/10 hover:bg-white/10 text-white backdrop-blur-md">
                Ver Funcionalidades
              </Button>
            </a>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="relative z-10 w-full max-w-5xl mx-auto mt-20"
        >
          <SmokeCard className={`grid grid-cols-2 md:grid-cols-4 gap-4 p-4 ${glassCard} backdrop-blur-xl`}>
            {stats.map((stat, idx) => (
              <div key={idx} className="relative z-10 flex flex-col items-center justify-center text-center p-6 border-r border-white/5 last:border-0 pointer-events-auto">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-[#8251EE] mb-4 shadow-inner backdrop-blur-sm">
                  {stat.icon}
                </div>
                <span className="text-3xl font-bold text-white mb-1 drop-shadow-md">{stat.value}</span>
                <span className="text-xs text-zinc-400 font-medium uppercase tracking-wider drop-shadow">{stat.label}</span>
              </div>
            ))}
          </SmokeCard>
        </motion.div>
      </section>

      <section id="how-it-works" className="py-24 relative z-10">
        <div className="container mx-auto px-6 max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold font-display tracking-tight text-white mb-4">
              A Lógica Operacional
            </h2>
            <p className="text-zinc-400 max-w-2xl mx-auto font-light">
              Uma abordagem sistemática em três passos para limpar a sua mente e focar os seus esforços nas tarefas mais impactantes.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {steps.map((step, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className={`${glassCard} p-8 flex flex-col relative overflow-hidden group`}
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-bl-full -mr-8 -mt-8 transition-transform group-hover:scale-110" />
                <div className="text-[#ccff00] bg-white/5 w-12 h-12 rounded-xl flex items-center justify-center mb-6">
                  {step.icon}
                </div>
                <div className="font-mono text-xs text-[#8251EE] font-bold mb-2">PASSOS {step.number}</div>
                <h3 className="text-xl font-bold text-white mb-3">{step.title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="py-24 relative z-10 bg-black/20">
        <div className="container mx-auto px-6 max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold font-display tracking-tight text-white mb-4">
              Módulos e Recursos
            </h2>
            <p className="text-zinc-400 max-w-2xl mx-auto font-light">
              Tudo o que você precisa para controlar prioridades com agilidade. Interfaces precisas e interações modernas.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {features.map((feature, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className={`${glassCard} p-8 group`}
              >
                <div className="mb-6 p-3 rounded-xl bg-white/5 inline-block text-[#8251EE] border border-white/5 group-hover:border-[#ccff00]/30 transition-colors">
                  {feature.icon}
                </div>
                <h3 className="text-lg font-bold text-white mb-3">{feature.title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed mb-4">{feature.desc}</p>
                <div className="pt-4 border-t border-white/5 mt-auto">
                  <span className="text-xs text-zinc-500 font-medium">{feature.detail}</span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="testimonials" className="py-24 relative z-10">
        <div className="container mx-auto px-6 max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-16 text-center"
          >
            <h2 className="text-3xl md:text-4xl font-bold font-display tracking-tight text-white mb-4">
              Feedback de Usuários
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((t, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className={`${glassCard} p-8 flex flex-col`}
              >
                <div className="flex gap-1 mb-6">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-[#ccff00] text-[#ccff00]" />
                  ))}
                </div>
                <p className="text-zinc-300 text-sm leading-relaxed mb-8 flex-1 italic">"{t.quote}"</p>
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-900 flex items-center justify-center font-bold text-white border border-white/10 shadow-inner">
                    {t.author[0]}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{t.author}</p>
                    <p className="text-xs text-zinc-500">{t.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="py-24 relative z-10 bg-black/20 border-t border-white/5">
        <div className="container mx-auto px-6 max-w-6xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-24 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="space-y-8"
            >
              <div>
                <h2 className="text-3xl md:text-4xl font-bold font-display tracking-tight text-white mb-4">
                  Pronto para otimizar?
                </h2>
                <p className="text-zinc-400 font-light leading-relaxed">
                  Junte-se a nós para aprimorar sua organização diária. Entre em contato se precisar de suporte técnico avançado ou implementações customizadas.
                </p>
              </div>

              <div className="space-y-4">
                {[
                  { icon: <Mail className="w-5 h-5" />, title: "E-mail", value: "felixskmarcio2@gmail.com" },
                  { icon: <Phone className="w-5 h-5" />, title: "Telefone", value: "+55 82 9.9827-4851" },
                  { icon: <MapPin className="w-5 h-5" />, title: "Local", value: "Penedo, AL - BRASIL" }
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                    <div className="text-[#8251EE]">{item.icon}</div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">{item.title}</h4>
                      <p className="text-sm text-zinc-400 mt-1">{item.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className={`${glassCard} p-8`}
            >
              <h3 className="text-xl font-bold text-white mb-6">Envie uma Mensagem</h3>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label className="text-zinc-400 text-xs uppercase tracking-wider">Identificação</Label>
                  <Input name="name" value={formData.name} onChange={handleInputChange} className="bg-black/20 border-white/10 text-white rounded-lg h-12 focus:border-[#8251EE] focus:ring-[#8251EE]/20 transition-all font-medium placeholder:text-zinc-700" placeholder="Seu nome" required />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400 text-xs uppercase tracking-wider">Contato</Label>
                  <Input name="email" type="email" value={formData.email} onChange={handleInputChange} className="bg-black/20 border-white/10 text-white rounded-lg h-12 focus:border-[#8251EE] focus:ring-[#8251EE]/20 transition-all font-medium placeholder:text-zinc-700" placeholder="seu.email@exemplo.com" required />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400 text-xs uppercase tracking-wider">Mensagem</Label>
                  <Textarea name="message" value={formData.message} onChange={handleInputChange} className="bg-black/20 border-white/10 text-white rounded-lg min-h-[120px] focus:border-[#8251EE] focus:ring-[#8251EE]/20 transition-all font-medium resize-none placeholder:text-zinc-700" placeholder="Conteúdo da mensagem..." required />
                </div>
                <Button type="submit" className="w-full h-12 bg-[#8251EE] text-white hover:bg-[#9366F5] rounded-xl font-medium shadow-lg shadow-[#8251EE]/20 mt-2" disabled={isSubmitting}>
                  {isSubmitting ? "Enviando..." : "Enviar Mensagem"}
                </Button>
                {submitStatus === 'success' && (
                  <p className="text-[#ccff00] text-sm text-center font-medium mt-4">Mensagem enviada com sucesso!</p>
                )}
              </form>
            </motion.div>
          </div>
        </div>
      </section>

      <footer className="bg-black/40 border-t border-white/10 pt-16 pb-8 relative z-10">
        <div className="container mx-auto px-6 max-w-6xl">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-10 border-b border-white/10 pb-12 mb-8">
            <div className="space-y-4 max-w-sm">
              <div className="flex items-center gap-2">
                <AnimatedEisenhowerIcon className="w-6 h-6 text-[#8251EE]" />
                <span className="font-display font-bold text-xl text-white">
                  EISENHOWER<span className="opacity-70 text-[#8251EE]">.SYS</span>
                </span>
              </div>
              <p className="text-sm text-zinc-500 leading-relaxed">
                Plataforma de produtividade tática. Otimize seu fluxo de trabalho gerenciando urgência e importância.
              </p>
            </div>
            <div className="flex gap-6">
              {[Github, Linkedin, Twitter].map((Icon, i) => (
                <a key={i} href="#" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-[#ccff00] hover:border-[#ccff00]/50 transition-colors">
                  <Icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          </div>
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-zinc-600 font-medium tracking-wide border-t-0">
            <p>&copy; 2026 EISENHOWER TASK MANAGER</p>
            <p>TODOS OS DIREITOS RESERVADOS • V2.5</p>
          </div>
        </div>
      </footer>
    </main>
  );
};

export default Landing;
