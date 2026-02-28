import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, Phone, MapPin, Github, Linkedin, Twitter, Target, LayoutGrid, Star, Send, Zap } from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(useGSAP, ScrollTrigger);
import TrueFocusLogo from '@/components/ui/TrueFocusLogo';
import AnimatedBackground from '@/components/ui/AnimatedBackground';

const AsteroidField = () => {
  const [asteroids, setAsteroids] = React.useState<any[]>([]);

  useEffect(() => {
    // Generate only on client side to avoid hydration mismatch
    const colors = ['#a855f7', '#22d3ee', '#ccff00', '#ffffff'];
    const generated = Array.from({ length: 25 }).map((_, i) => {
      // Chuva de meteoros organizada: da direita/cima para esquerda/baixo
      const startX = Math.random() * 150; // 0vw até 150vw
      const startY = Math.random() * -100 - 20; // Começa acima da tela

      const distance = Math.random() * 150 + 100;
      const endX = startX - distance;
      const endY = startY + distance;

      const size = Math.random() * 1.5 + 0.5;
      const duration = Math.random() * 4 + 3;

      return {
        id: i,
        startX: `${startX}vw`,
        startY: `${startY}vh`,
        endX: `${endX}vw`,
        endY: `${endY}vh`,
        angle: 135, // Todos no mesmo ângulo
        size,
        delay: Math.random() * 10,
        duration,
        color: colors[Math.floor(Math.random() * colors.length)],
        blur: Math.random() > 0.6 ? 'blur-[1px]' : 'blur-[0px]',
        trailLength: distance * 1.5, // Rastro longo para dar sensação de velocidade
      };
    });
    setAsteroids(generated);
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none perspective-container flex items-center justify-center overflow-hidden z-0">
      {asteroids.map((ast) => (
        <div
          key={ast.id}
          className={`absolute top-0 left-0 flex items-center justify-center ${ast.blur}`}
          style={{
            '--startX': ast.startX,
            '--startY': ast.startY,
            '--endX': ast.endX,
            '--endY': ast.endY,
            opacity: 0,
            animation: `meteorShower ${ast.duration}s linear ${ast.delay}s infinite`,
          } as React.CSSProperties}
        >
          {/* Corpo Escaldante do Asteroide */}
          <div
            className="rounded-full relative z-10"
            style={{
              width: `${ast.size}px`,
              height: `${ast.size}px`,
              backgroundColor: ast.color,
              boxShadow: `0 0 ${ast.size * 4}px ${ast.color}, 0 0 ${ast.size * 2}px #ffffff`,
            }}
          />
          {/* Rastro (Cauda do Asteroide) */}
          <div
            className="absolute origin-left"
            style={{
              height: `${Math.max(1, ast.size * 0.4)}px`,
              width: `${ast.trailLength}px`,
              left: '50%',
              top: '50%',
              // Subtraindo ast.size / 2 em translate X puxa a cauda até o centro, mesmo lado em todas rotações, transform origin a fixa.
              transform: `translate(0, -50%) rotate(${ast.angle + 180}deg)`,
              background: `linear-gradient(90deg, ${ast.color}, transparent)`,
              opacity: 0.8,
              boxShadow: `0 0 ${ast.size}px ${ast.color}`,
              borderRadius: '999px',
            }}
          />
        </div>
      ))}
    </div>
  );
};

const Landing = () => {
  const mainRef = useRef<HTMLDivElement>(null);

  // Animações GSAP da seção hero — entrada cinematográfica sequencial
  useGSAP(() => {
    // Estado inicial: todos os elementos começam invisíveis
    gsap.set(['.hero-badge', '.hero-title', '.hero-description', '.hero-buttons', '.hero-hud'], {
      opacity: 0,
    });

    const tl = gsap.timeline({
      defaults: { ease: 'power4.out' },
      delay: 0.5, // Delay inicial para garantir que o usuário veja
    });

    // Badge — surge do topo com glow
    tl.fromTo('.hero-badge',
      { opacity: 0, y: -50, scale: 0.8, filter: 'blur(10px)' },
      { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.0 }
    )
      // Título — escala dramática com deslocamento grande
      .fromTo('.hero-title',
        { opacity: 0, y: 100, scale: 0.85, filter: 'blur(8px)' },
        { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.8 },
        '-=0.5'
      )
      // Parágrafo — slide suave
      .fromTo('.hero-description',
        { opacity: 0, y: 60, filter: 'blur(5px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.2 },
        '-=1.0'
      )
      // Botões — entrada com bounce sutil
      .fromTo('.hero-buttons',
        { opacity: 0, y: 50, scale: 0.9 },
        { opacity: 1, y: 0, scale: 1, duration: 1.0, ease: 'back.out(1.2)' },
        '-=0.6'
      )
      // HUDs flutuantes laterais — entram dos lados com stagger
      .fromTo('.hero-hud',
        { opacity: 0, x: (index: number) => index === 0 ? -80 : 80, scale: 0.85 },
        { opacity: 0.7, x: 0, scale: 1, duration: 1.0, stagger: 0.3 },
        '-=0.5'
      );

    // ─── ScrollTrigger Reveal para todas as seções ───

    // Barra de stats — sobe com stagger nos filhos
    gsap.fromTo('.sr-stats',
      { opacity: 0, y: 60, filter: 'blur(5px)' },
      {
        opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.0, ease: 'power3.out',
        scrollTrigger: { trigger: '.sr-stats', start: 'top 85%', toggleActions: 'play none none none' }
      }
    );

    // Workflow header — texto e barra
    gsap.fromTo('.sr-workflow-section > div:first-child',
      { opacity: 0, x: -50 },
      {
        opacity: 1, x: 0, duration: 1.0, ease: 'power3.out',
        scrollTrigger: { trigger: '.sr-workflow-section', start: 'top 80%', toggleActions: 'play none none none' }
      }
    );

    // Workflow cards — stagger nos 3 cards
    const workflowCards = gsap.utils.toArray('.sr-workflow-cards > div') as HTMLElement[];
    workflowCards.forEach((card, i) => {
      gsap.fromTo(card,
        { opacity: 0, y: 80, scale: 0.9, filter: 'blur(6px)' },
        {
          opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.0, delay: i * 0.2, ease: 'power3.out',
          scrollTrigger: { trigger: '.sr-workflow-cards', start: 'top 85%', toggleActions: 'play none none none' }
        }
      );
    });

    // Seção Módulos — reveal geral + stagger nos cards
    gsap.fromTo('.sr-modules > .relative > .text-center',
      { opacity: 0, y: 50 },
      {
        opacity: 1, y: 0, duration: 1.0, ease: 'power3.out',
        scrollTrigger: { trigger: '.sr-modules', start: 'top 80%', toggleActions: 'play none none none' }
      }
    );

    const moduleCards = gsap.utils.toArray('.sr-modules .grid > div') as HTMLElement[];
    moduleCards.forEach((card, i) => {
      gsap.fromTo(card,
        { opacity: 0, y: 70, scale: 0.9, filter: 'blur(4px)' },
        {
          opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.0, delay: i * 0.15, ease: 'power3.out',
          scrollTrigger: { trigger: '.sr-modules .grid', start: 'top 85%', toggleActions: 'play none none none' }
        }
      );
    });

    // Seção Depoimentos — cards entram dos lados
    const testimonialCards = gsap.utils.toArray('.sr-testimonials .flex > div') as HTMLElement[];
    testimonialCards.forEach((card, i) => {
      gsap.fromTo(card,
        { opacity: 0, x: i === 0 ? -60 : 60, scale: 0.95, filter: 'blur(4px)' },
        {
          opacity: 1, x: 0, scale: 1, filter: 'blur(0px)', duration: 1.2, ease: 'power3.out',
          scrollTrigger: { trigger: '.sr-testimonials', start: 'top 80%', toggleActions: 'play none none none' }
        }
      );
    });

    // Seção Contato — reveal geral
    gsap.fromTo('.sr-contact > div',
      { opacity: 0, y: 80, scale: 0.95, filter: 'blur(6px)' },
      {
        opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.2, ease: 'power3.out',
        scrollTrigger: { trigger: '.sr-contact', start: 'top 80%', toggleActions: 'play none none none' }
      }
    );

  }, { scope: mainRef });

  return (
    <>
      <AnimatedBackground />
      <main ref={mainRef} className="min-h-screen bg-[#020617]/80 text-slate-200 font-display selection:bg-[#a855f7]/30 selection:text-white overflow-x-hidden relative">
        <div className="cinematic-mesh-bg">
          <div className="cinematic-mesh-overlay"></div>
        </div>
        <div className="perspective-grid"></div>
        <div className="scanline-overlay"></div>

        <div className="fixed inset-0 pointer-events-none z-0 opacity-60">
          <div className="particle" style={{ left: '10%', top: '80%', width: '2px', height: '2px', animationDelay: '0s', animationDuration: '10s' }}></div>
          <div className="particle" style={{ left: '30%', top: '60%', width: '3px', height: '3px', animationDelay: '2s', animationDuration: '12s', background: '#a855f7', boxShadow: '0 0 8px #a855f7' }}></div>
          <div className="particle" style={{ left: '70%', top: '40%', width: '2px', height: '2px', animationDelay: '4s', animationDuration: '9s' }}></div>
          <div className="particle" style={{ left: '90%', top: '70%', width: '4px', height: '4px', animationDelay: '1s', animationDuration: '14s', background: '#ccff00', boxShadow: '0 0 8px #ccff00' }}></div>
          <div className="particle" style={{ left: '50%', top: '50%', width: '2px', height: '2px', animationDelay: '5s', animationDuration: '11s' }}></div>
        </div>

        <div className="fixed top-0 left-0 right-0 z-50 flex justify-center px-4 pt-6">
          <header className="glass-panel w-full max-w-7xl rounded-full px-8 py-4 relative flex items-center justify-between ring-1 ring-white/10 shadow-neon">
            <div className="absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-[#a855f7] to-transparent opacity-50"></div>
            <div className="flex items-center gap-3 relative z-10">
              <div className="text-[#ccff00] animate-pulse-slow drop-shadow-[0_0_8px_rgba(204,255,0,0.8)]">
                <span className="material-symbols-outlined text-3xl font-bold">grid_view</span>
              </div>
              <TrueFocusLogo />
            </div>
            <nav className="hidden md:flex items-center gap-8 relative z-10 font-mono text-xs tracking-widest">
              <a className="text-slate-400 hover:text-cyan-400 hover:drop-shadow-[0_0_5px_rgba(34,211,238,0.8)] transition-all uppercase" href="#como-funciona">Operação</a>
              <a className="text-slate-400 hover:text-cyan-400 hover:drop-shadow-[0_0_5px_rgba(34,211,238,0.8)] transition-all uppercase" href="#modulos">Módulos</a>
              <a className="text-slate-400 hover:text-cyan-400 hover:drop-shadow-[0_0_5px_rgba(34,211,238,0.8)] transition-all uppercase" href="#relatorios">Analytics</a>
              <a className="text-slate-400 hover:text-cyan-400 hover:drop-shadow-[0_0_5px_rgba(34,211,238,0.8)] transition-all uppercase" href="#contato">Comando</a>
            </nav>
            <div className="flex items-center gap-4 relative z-10">
              <Link to="/login">
                <button className="bg-[#a855f7]/20 hover:bg-[#a855f7]/40 text-cyan-300 text-xs font-bold font-mono uppercase px-6 py-2.5 rounded-full transition-all border border-[#a855f7]/50 hover:border-cyan-400 hover:shadow-[0_0_15px_rgba(6,182,212,0.4)] backdrop-blur-md">
                  // Login
                </button>
              </Link>
            </div>
          </header>
        </div>

        <section className="relative container mx-auto px-6 py-24 pt-48 text-center z-20">
          {/* Efeitos Especiais de Background do Hero */}
          <div className="absolute inset-0 pointer-events-none -z-10 flex items-center justify-center overflow-hidden">
            <AsteroidField />
            <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-[#a855f7]/10 rounded-full blur-[120px] animate-[pulse_6s_ease-in-out_infinite] mix-blend-screen"></div>
            <div className="absolute bottom-1/4 left-1/4 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[120px] animate-[pulse_8s_ease-in-out_infinite] mix-blend-screen"></div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[#ccff00]/5 rounded-full blur-[150px] animate-[pulse_10s_ease-in-out_infinite] mix-blend-screen"></div>

            {/* Textura extra para profundidade no hero - REDUZIDA OPACIDADE */}
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5 mix-blend-overlay"></div>

            {/* Linhas transversais animadas - REDUZIDA INTENSIDADE e VELOCIDADE */}
            <div className="absolute h-px w-[200%] bg-gradient-to-r from-transparent via-[#a855f7]/20 to-transparent top-1/3 -left-1/2 -rotate-12 animate-[pulse_6s_ease-in-out_infinite]"></div>
            <div className="absolute h-px w-[200%] bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent bottom-1/3 -left-1/2 rotate-12 animate-[pulse_8s_ease-in-out_infinite]"></div>
          </div>

          <div className="hero-badge inline-flex items-center gap-3 px-6 py-2 rounded-full border border-cyan-500/30 bg-cyan-950/30 text-cyan-400 text-[11px] font-bold font-mono uppercase tracking-[0.2em] mb-10 shadow-[0_0_15px_rgba(6,182,212,0.15)] backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400 shadow-[0_0_8px_#22d3ee]"></span>
            </span>
            System: Online V2.4 [MESH_ACTIVE]
          </div>
          <h1 className="hero-title text-6xl md:text-9xl font-display font-black mb-8 leading-[0.9] max-w-6xl mx-auto text-gradient-cinematic tracking-tight uppercase relative">
            Domine Suas <br />
            <span className="relative inline-block text-white">
              Ações
              <span className="absolute -inset-1 bg-[#a855f7]/20 blur-2xl -z-10 animate-pulse"></span>
            </span>
            <span className="text-slate-400/80"> Prioritárias</span>
          </h1>
          <p className="hero-description text-slate-300 font-mono text-sm md:text-lg max-w-3xl mx-auto mb-16 border-l-4 border-[#a855f7] pl-6 text-left md:text-center md:border-l-0 md:pl-0 leading-relaxed relative bg-gradient-to-r from-transparent via-black/20 to-transparent p-4 rounded-lg backdrop-blur-sm">
            <span className="text-[#a855f7] font-bold">[GERENCIADOR TÁTICO]</span> Converta o caos em clareza estratégica. Processamento da Matriz de Eisenhower com interface neural simulada e feedback háptico visual.
          </p>
          <div className="hero-buttons flex flex-wrap justify-center gap-6 relative z-20">
            <Link to="/login">
              <button className="group btn-cinematic text-white font-bold font-display uppercase tracking-wider px-10 py-5 rounded-sm flex items-center gap-4 relative overflow-hidden">
                <span className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></span>
                <span className="relative z-10 text-lg">Iniciar Protocolo</span>
                <span className="material-symbols-outlined relative z-10 group-hover:translate-x-1 transition-transform text-[#ccff00]">bolt</span>
              </button>
            </Link>
            <button className="glass-panel hover:bg-white/5 border-white/10 hover:border-cyan-400 text-slate-200 font-bold font-display uppercase tracking-wider px-10 py-5 rounded-sm transition-all flex items-center gap-3 relative overflow-hidden group">
              <span className="size-2 bg-cyan-400 rounded-full group-hover:shadow-[0_0_10px_#22d3ee] transition-shadow"></span>
              <span className="relative z-10 text-lg">Documentação</span>
              <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-cyan-400 group-hover:w-full transition-all duration-300"></div>
            </button>
          </div>
          <div className="hero-hud absolute top-20 left-10 text-[#a855f7] animate-float blur-[0.5px] opacity-70 hidden lg:block" style={{ animationDelay: '0s' }}>
            <div className="border border-[#a855f7]/30 p-2 rounded bg-[#0a101f]/60 backdrop-blur font-mono text-xs shadow-neon">
              &gt; MESH_INPUT_RECEIVED<br />
              &gt; PROCESSING_VECTORS...
            </div>
          </div>
          <div className="hero-hud absolute bottom-40 right-10 text-cyan-400 animate-float opacity-70 hidden lg:block" style={{ animationDelay: '2s' }}>
            <div className="border border-cyan-500/30 p-2 rounded bg-[#0a101f]/60 backdrop-blur font-mono text-xs text-right shadow-neon-cyan">
              STATUS: OPTIMAL<br />
              LATENCY: 4ms
            </div>
          </div>
        </section>

        <section className="sr-stats container mx-auto px-6 mb-32 relative z-20">
          <div className="glass-panel rounded-xl p-1 grid grid-cols-2 md:grid-cols-4 gap-0 overflow-hidden border border-white/10 shadow-lg cyber-border">
            <div className="bg-[#0a101f]/40 p-8 flex flex-col items-center justify-center text-center gap-2 border-r border-b md:border-b-0 border-white/5 hover:bg-white/5 transition-colors group relative">
              <div className="absolute top-2 right-2 size-2 bg-[#a855f7] rounded-full opacity-0 group-hover:opacity-100 shadow-[0_0_10px_#a855f7] transition-all"></div>
              <span className="material-symbols-outlined text-[#a855f7] group-hover:text-cyan-400 transition-all text-4xl mb-2">view_quilt</span>
              <p className="text-4xl font-black font-display text-white">04</p>
              <p className="text-slate-500 text-xs font-mono uppercase tracking-widest group-hover:text-cyan-400 transition-colors">Quadrantes</p>
            </div>
            <div className="bg-[#0a101f]/40 p-8 flex flex-col items-center justify-center text-center gap-2 border-r border-b md:border-b-0 border-white/5 hover:bg-white/5 transition-colors group relative">
              <div className="absolute top-2 right-2 size-2 bg-[#a855f7] rounded-full opacity-0 group-hover:opacity-100 shadow-[0_0_10px_#a855f7] transition-all"></div>
              <span className="material-symbols-outlined text-[#a855f7] group-hover:text-cyan-400 transition-all text-4xl mb-2">all_inclusive</span>
              <p className="text-4xl font-black font-display text-white">INF</p>
              <p className="text-slate-500 text-xs font-mono uppercase tracking-widest group-hover:text-cyan-400 transition-colors">Sincronização</p>
            </div>
            <div className="bg-[#0a101f]/40 p-8 flex flex-col items-center justify-center text-center gap-2 border-r border-white/5 hover:bg-white/5 transition-colors group relative">
              <div className="absolute top-2 right-2 size-2 bg-[#a855f7] rounded-full opacity-0 group-hover:opacity-100 shadow-[0_0_10px_#a855f7] transition-all"></div>
              <span className="material-symbols-outlined text-[#a855f7] group-hover:text-cyan-400 transition-all text-4xl mb-2">timer</span>
              <p className="text-4xl font-black font-display text-white">24/7</p>
              <p className="text-slate-500 text-xs font-mono uppercase tracking-widest group-hover:text-cyan-400 transition-colors">Uptime</p>
            </div>
            <div className="bg-[#0a101f]/40 p-8 flex flex-col items-center justify-center text-center gap-2 hover:bg-white/5 transition-colors group relative">
              <div className="absolute top-2 right-2 size-2 bg-[#ccff00] rounded-full opacity-0 group-hover:opacity-100 shadow-[0_0_10px_#ccff00] transition-all"></div>
              <span className="material-symbols-outlined text-[#a855f7] group-hover:text-cyan-400 transition-all text-4xl mb-2">verified_user</span>
              <p className="text-4xl font-black font-display text-white">100%</p>
              <p className="text-slate-500 text-xs font-mono uppercase tracking-widest group-hover:text-cyan-400 transition-colors">Criptografia</p>
            </div>
          </div>
        </section>

        <section className="sr-workflow-section relative container mx-auto px-6 py-24" id="como-funciona">
          <div className="absolute top-1/2 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#a855f7]/30 to-transparent -z-10 hidden md:block"></div>
          <div className="mb-20 flex flex-col md:flex-row justify-between items-end gap-6 relative z-10">
            <div>
              <div className="text-[#ccff00] font-mono text-xs uppercase tracking-[0.3em] mb-2 flex items-center gap-2">
                <span className="size-1 bg-[#ccff00] shadow-[0_0_5px_#ccff00]"></span> Workflow
              </div>
              <h2 className="text-5xl md:text-6xl font-display font-black mb-4 tracking-tight text-white drop-shadow-md">Lógica Operacional</h2>
              <div className="h-1 w-24 bg-gradient-to-r from-[#a855f7] to-cyan-400 shadow-[0_0_15px_rgba(168,85,247,0.6)]"></div>
            </div>
            <p className="text-slate-400 max-w-sm text-sm font-mono text-right md:text-left border-r-2 md:border-r-0 md:border-l-2 border-[#a855f7]/50 pr-4 md:pr-0 md:pl-6 leading-relaxed">
              Execução de sub-rotinas para converter inputs caóticos em outputs estratégicos. Protocolo de triagem ativo.
            </p>
          </div>
          <div className="sr-workflow-cards grid md:grid-cols-3 gap-8">
            <div className="glass-panel rounded-2xl relative overflow-hidden group hover:-translate-y-2 transition-transform duration-300 cyber-border">
              <div className="h-full p-8 backdrop-blur-3xl bg-[#0a101f]/30">
                <div className="absolute inset-0 bg-gradient-to-br from-[#a855f7]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div className="absolute top-10 right-10 size-1 bg-cyan-400 rounded-full opacity-0 group-hover:opacity-100 animate-ping"></div>
                <div className="absolute -right-4 -top-8 text-9xl font-black text-white/5 font-display select-none transition-colors group-hover:text-[#a855f7]/10">01</div>
                <div className="relative z-10">
                  <div className="size-16 rounded-sm bg-white/5 border border-white/10 flex items-center justify-center mb-8 group-hover:border-[#a855f7]/50 group-hover:shadow-[0_0_20px_rgba(168,85,247,0.2)] transition-all">
                    <span className="material-symbols-outlined text-cyan-400 text-4xl drop-shadow-[0_0_5px_rgba(34,211,238,0.8)]">input</span>
                  </div>
                  <h3 className="text-3xl font-bold mb-3 font-display uppercase tracking-wide text-white">Capture</h3>
                  <p className="text-slate-400 text-sm leading-relaxed border-l-2 border-white/10 pl-4 group-hover:border-[#a855f7] transition-colors font-mono">
                    Input de dados brutos. Registre instantaneamente qualquer vetor de tarefa antes da perda de sinal.
                  </p>
                </div>
              </div>
            </div>
            <div className="glass-panel rounded-2xl relative overflow-hidden group hover:-translate-y-2 transition-transform duration-300 cyber-border">
              <div className="h-full p-8 backdrop-blur-3xl bg-[#0a101f]/30">
                <div className="absolute inset-0 bg-gradient-to-br from-[#a855f7]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div className="absolute top-20 right-20 size-1 bg-cyan-400 rounded-full opacity-0 group-hover:opacity-100 animate-ping" style={{ animationDelay: '0.5s' }}></div>
                <div className="absolute -right-4 -top-8 text-9xl font-black text-white/5 font-display select-none transition-colors group-hover:text-[#a855f7]/10">02</div>
                <div className="relative z-10">
                  <div className="size-16 rounded-sm bg-white/5 border border-white/10 flex items-center justify-center mb-8 group-hover:border-[#a855f7]/50 group-hover:shadow-[0_0_20px_rgba(168,85,247,0.2)] transition-all">
                    <span className="material-symbols-outlined text-cyan-400 text-4xl drop-shadow-[0_0_5px_rgba(34,211,238,0.8)]">account_tree</span>
                  </div>
                  <h3 className="text-3xl font-bold mb-3 font-display uppercase tracking-wide text-white">Classifique</h3>
                  <p className="text-slate-400 text-sm leading-relaxed border-l-2 border-white/10 pl-4 group-hover:border-[#a855f7] transition-colors font-mono">
                    Algoritmo de triagem. A IA categoriza demandas por Urgência/Importância nos clusters corretos.
                  </p>
                </div>
              </div>
            </div>
            <div className="glass-panel rounded-2xl relative overflow-hidden group hover:-translate-y-2 transition-transform duration-300 cyber-border">
              <div className="h-full p-8 backdrop-blur-3xl bg-[#0a101f]/30">
                <div className="absolute inset-0 bg-gradient-to-br from-[#a855f7]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div className="absolute bottom-10 right-10 size-1 bg-cyan-400 rounded-full opacity-0 group-hover:opacity-100 animate-ping" style={{ animationDelay: '1s' }}></div>
                <div className="absolute -right-4 -top-8 text-9xl font-black text-white/5 font-display select-none transition-colors group-hover:text-[#a855f7]/10">03</div>
                <div className="relative z-10">
                  <div className="size-16 rounded-sm bg-white/5 border border-white/10 flex items-center justify-center mb-8 group-hover:border-[#a855f7]/50 group-hover:shadow-[0_0_20px_rgba(168,85,247,0.2)] transition-all">
                    <span className="material-symbols-outlined text-cyan-400 text-4xl drop-shadow-[0_0_5px_rgba(34,211,238,0.8)]">rocket_launch</span>
                  </div>
                  <h3 className="text-3xl font-bold mb-3 font-display uppercase tracking-wide text-white">Execute</h3>
                  <p className="text-slate-400 text-sm leading-relaxed border-l-2 border-white/10 pl-4 group-hover:border-[#a855f7] transition-colors font-mono">
                    Deployment tático. Foque energia no Quadrante 1. Elimine ruídos e tarefas de baixo valor.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="sr-modules container mx-auto px-6 py-24 border-y border-white/10 relative overflow-hidden" id="modulos">
          <div className="absolute inset-0 flex items-center justify-center opacity-30 pointer-events-none">
            <div className="grid grid-cols-2 grid-rows-2 w-[800px] h-[600px] border border-[#a855f7]/20 rounded-lg overflow-hidden rotate-3 transform scale-110">
              <div className="border-r border-b border-[#a855f7]/20 bg-[#a855f7]/5 relative">
                <div className="absolute top-4 left-4 size-3 bg-[#ccff00] rounded-full animate-pulse shadow-[0_0_15px_#ccff00]"></div>
                <div className="absolute top-4 right-4 text-xs font-mono text-[#ccff00]">DO FIRST</div>
              </div>
              <div className="border-b border-[#a855f7]/20 relative bg-cyan-500/5">
                <div className="absolute top-10 right-10 size-3 bg-cyan-400 rounded-full animate-pulse shadow-[0_0_15px_#22d3ee]"></div>
                <div className="absolute top-4 right-4 text-xs font-mono text-cyan-400">SCHEDULE</div>
              </div>
              <div className="border-r border-[#a855f7]/20 relative bg-white/5">
                <div className="absolute bottom-1/3 left-10 size-2 bg-white/50 rounded-full"></div>
                <div className="absolute top-4 right-4 text-xs font-mono text-white/50">DELEGATE</div>
              </div>
              <div className="relative bg-red-500/5">
                <div className="absolute bottom-4 right-4 text-xs font-mono text-red-500/50">DELETE</div>
              </div>
            </div>
          </div>
          <div className="relative z-10">
            <div className="text-center mb-20">
              <span className="text-[#ccff00] font-mono text-xs uppercase tracking-[0.3em] mb-3 block text-glow-accent">// Capabilities</span>
              <h2 className="text-5xl md:text-7xl font-display font-black mb-6 text-white uppercase">Módulos do Sistema</h2>
              <p className="text-slate-400 max-w-2xl mx-auto font-mono text-sm border-b border-[#a855f7]/30 pb-4 inline-block">Ferramentas de alta performance para operadores exigentes.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="glass-panel border border-white/10 p-1 rounded-lg group hover:border-[#a855f7]/50 transition-all duration-300 shadow-xl overflow-hidden hover:shadow-neon">
                <div className="bg-gradient-to-b from-white/5 to-transparent p-8 h-full relative group-hover:bg-white/5 transition-colors">
                  <div className="absolute top-4 right-4 text-[#a855f7]/50 group-hover:text-[#a855f7] transition-colors">
                    <span className="material-symbols-outlined text-sm">settings_suggest</span>
                  </div>
                  <div className="bg-[#a855f7]/10 size-16 rounded-sm border border-[#a855f7]/30 flex items-center justify-center mb-8 shadow-[0_0_20px_rgba(168,85,247,0.1)] group-hover:scale-110 transition-transform duration-300">
                    <span className="material-symbols-outlined text-[#a855f7] text-4xl group-hover:text-white transition-colors">grid_on</span>
                  </div>
                  <h3 className="text-2xl font-bold mb-3 text-white group-hover:text-[#a855f7] transition-colors font-display uppercase tracking-wide">Matriz Interativa</h3>
                  <p className="text-slate-400 text-sm leading-relaxed mb-8 font-mono text-xs">Interface drag-and-drop para mover tarefas entre quadrantes. Visualização tática de workload.</p>
                  <div className="w-full bg-white/10 h-1 rounded-full overflow-hidden mb-6">
                    <div className="h-full bg-[#ccff00] w-2/3 group-hover:w-full transition-all duration-700 shadow-[0_0_10px_#ccff00]"></div>
                  </div>
                  <a className="text-[#ccff00] font-bold text-xs uppercase tracking-widest flex items-center gap-2 hover:text-white transition-all group-hover:translate-x-2" href="#">
                    <span className="material-symbols-outlined text-sm">terminal</span> Acessar Módulo
                  </a>
                </div>
              </div>
              <div className="glass-panel border border-white/10 p-1 rounded-lg group hover:border-cyan-400/50 transition-all duration-300 shadow-xl overflow-hidden hover:shadow-neon-cyan">
                <div className="bg-gradient-to-b from-white/5 to-transparent p-8 h-full relative group-hover:bg-white/5 transition-colors">
                  <div className="absolute top-4 right-4 text-cyan-400/50 group-hover:text-cyan-400 transition-colors">
                    <span className="material-symbols-outlined text-sm">security</span>
                  </div>
                  <div className="bg-cyan-500/10 size-16 rounded-sm border border-cyan-500/30 flex items-center justify-center mb-8 shadow-[0_0_20px_rgba(6,182,212,0.1)] group-hover:scale-110 transition-transform duration-300">
                    <span className="material-symbols-outlined text-cyan-400 text-4xl group-hover:text-white transition-colors">encrypted</span>
                  </div>
                  <h3 className="text-2xl font-bold mb-3 text-white group-hover:text-cyan-400 transition-colors font-display uppercase tracking-wide">Security Core</h3>
                  <p className="text-slate-400 text-sm leading-relaxed mb-8 font-mono text-xs">Proteção nível militar. 2FA e criptografia AES-256 mantêm seus planos estratégicos em sigilo.</p>
                  <div className="w-full bg-white/10 h-1 rounded-full overflow-hidden mb-6">
                    <div className="h-full bg-cyan-400 w-full group-hover:w-full transition-all duration-700 shadow-[0_0_10px_#22d3ee]"></div>
                  </div>
                  <a className="text-cyan-400 font-bold text-xs uppercase tracking-widest flex items-center gap-2 hover:text-white transition-all group-hover:translate-x-2" href="#">
                    <span className="material-symbols-outlined text-sm">terminal</span> Verificar Status
                  </a>
                </div>
              </div>
              <div className="glass-panel border border-white/10 p-1 rounded-lg group hover:border-[#a855f7]/50 transition-all duration-300 shadow-xl overflow-hidden hover:shadow-neon">
                <div className="bg-gradient-to-b from-white/5 to-transparent p-8 h-full relative group-hover:bg-white/5 transition-colors">
                  <div className="absolute top-4 right-4 text-[#a855f7]/50 group-hover:text-[#a855f7] transition-colors">
                    <span className="material-symbols-outlined text-sm">sync_alt</span>
                  </div>
                  <div className="bg-[#a855f7]/10 size-16 rounded-sm border border-[#a855f7]/30 flex items-center justify-center mb-8 shadow-[0_0_20px_rgba(168,85,247,0.1)] group-hover:scale-110 transition-transform duration-300">
                    <span className="material-symbols-outlined text-[#a855f7] text-4xl group-hover:text-white transition-colors">cloud_sync</span>
                  </div>
                  <h3 className="text-2xl font-bold mb-3 text-white group-hover:text-[#a855f7] transition-colors font-display uppercase tracking-wide">Nuvem Neural</h3>
                  <p className="text-slate-400 text-sm leading-relaxed mb-8 font-mono text-xs">Dados sincronizados instantaneamente via uplink. Desktop, web e mobile operando em uníssono.</p>
                  <div className="w-full bg-white/10 h-1 rounded-full overflow-hidden mb-6">
                    <div className="h-full bg-[#ccff00] w-1/2 group-hover:w-3/4 transition-all duration-700 shadow-[0_0_10px_#ccff00]"></div>
                  </div>
                  <a className="text-[#ccff00] font-bold text-xs uppercase tracking-widest flex items-center gap-2 hover:text-white transition-all group-hover:translate-x-2" href="#">
                    <span className="material-symbols-outlined text-sm">terminal</span> Sincronizar
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="sr-testimonials container mx-auto px-6 py-24 overflow-hidden relative" id="relatorios">
          <div className="absolute -right-20 top-40 text-white/5 rotate-12 select-none pointer-events-none">
            <span className="material-symbols-outlined text-[400px]">format_quote</span>
          </div>
          <h2 className="text-4xl font-display font-black mb-16 text-center tracking-tight text-white">Registro de Operadores <span className="text-[#ccff00] text-glow-accent">Verificados</span></h2>
          <div className="flex flex-col md:flex-row gap-8 relative z-10">
            <div className="glass-panel p-10 rounded-xl flex-1 border border-white/10 hover:border-[#a855f7]/50 transition-colors relative group cyber-border">
              <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-[#a855f7] opacity-50 group-hover:opacity-100 transition-opacity"></div>
              <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-[#a855f7] opacity-50 group-hover:opacity-100 transition-opacity"></div>
              <div className="flex justify-between items-start mb-6">
                <div className="flex gap-1 text-[#ccff00] text-xs">
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                </div>
                <span className="text-xs font-mono text-cyan-400/80 bg-black/50 px-2 py-1 rounded border border-cyan-400/20">ID: #8821</span>
              </div>
              <p className="italic text-slate-300 mb-8 text-lg leading-relaxed font-light">"O Eisenhower.SYS mudou completamente como gerencio minha startup. A clareza visual dos quadrantes é imbatível. É como um HUD para a vida real."</p>
              <div className="flex items-center gap-4 border-t border-white/5 pt-6">
                <div className="size-14 rounded-full bg-gradient-to-tr from-[#a855f7] to-blue-900 border-2 border-white/10 ring-2 ring-[#a855f7]/20"></div>
                <div>
                  <p className="font-bold text-white font-display uppercase tracking-wide">Ricardo Silva</p>
                  <p className="text-[10px] text-[#a855f7] font-mono uppercase tracking-widest">CEO, TechFlow</p>
                </div>
              </div>
            </div>
            <div className="glass-panel p-10 rounded-xl flex-1 border border-white/10 hover:border-accent/50 transition-colors relative group cyber-border">
              <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-[#ccff00] opacity-50 group-hover:opacity-100 transition-opacity"></div>
              <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-[#ccff00] opacity-50 group-hover:opacity-100 transition-opacity"></div>
              <div className="flex justify-between items-start mb-6">
                <div className="flex gap-1 text-[#ccff00] text-xs">
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                  <span className="material-symbols-outlined text-sm fill-1 drop-shadow-[0_0_5px_rgba(204,255,0,0.6)]">star</span>
                </div>
                <span className="text-xs font-mono text-cyan-400/80 bg-black/50 px-2 py-1 rounded border border-cyan-400/20">ID: #9942</span>
              </div>
              <p className="italic text-slate-300 mb-8 text-lg leading-relaxed font-light">"Interface limpa, rápida e extremamente eficiente. Os relatórios de produtividade eliminam qualquer dúvida sobre onde meu tempo está sendo investido."</p>
              <div className="flex items-center gap-4 border-t border-white/5 pt-6">
                <div className="size-14 rounded-full bg-gradient-to-tr from-[#ccff00]/80 to-green-900 border-2 border-white/10 ring-2 ring-[#ccff00]/20"></div>
                <div>
                  <p className="font-bold text-white font-display uppercase tracking-wide">Beatriz Neves</p>
                  <p className="text-[10px] text-[#ccff00] font-mono uppercase tracking-widest">Product Manager</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="sr-contact container mx-auto px-6 py-24" id="contato">
          <div className="glass-panel rounded-[2rem] p-10 md:p-16 border border-white/10 relative overflow-hidden">
            <div className="grid md:grid-cols-2 gap-16 items-center relative z-10">
              <div>
                <h2 className="text-5xl font-display font-black mb-8 tracking-tighter text-white">Conecte-se ao <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#a855f7] to-cyan-400">Mainframe</span></h2>
                <p className="text-slate-400 mb-10 text-lg font-light leading-relaxed">Precisa de suporte tático ou uma demonstração personalizada? Nossa equipe de operações especiais está em standby.</p>
                <div className="space-y-6 font-mono text-sm">
                  <div className="flex items-center gap-4 group">
                    <div className="bg-[#a855f7]/10 p-4 rounded-md text-[#a855f7] border border-[#a855f7]/20 group-hover:bg-[#a855f7] group-hover:text-white transition-all shadow-[0_0_10px_rgba(168,85,247,0.1)] group-hover:shadow-[0_0_20px_rgba(168,85,247,0.5)]">
                      <span className="material-symbols-outlined">mail</span>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">Comms Link</p>
                      <p className="text-white hover:text-cyan-400 transition-colors cursor-pointer text-base">suporte@eisenhower.sys</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 group">
                    <div className="bg-[#a855f7]/10 p-4 rounded-md text-[#a855f7] border border-[#a855f7]/20 group-hover:bg-[#a855f7] group-hover:text-white transition-all shadow-[0_0_10px_rgba(168,85,247,0.1)] group-hover:shadow-[0_0_20px_rgba(168,85,247,0.5)]">
                      <span className="material-symbols-outlined">call</span>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">Secure Line</p>
                      <p className="text-white hover:text-cyan-400 transition-colors cursor-pointer text-base">+55 (11) 98765-4321</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 group">
                    <div className="bg-[#a855f7]/10 p-4 rounded-md text-[#a855f7] border border-[#a855f7]/20 group-hover:bg-[#a855f7] group-hover:text-white transition-all shadow-[0_0_10px_rgba(168,85,247,0.1)] group-hover:shadow-[0_0_20px_rgba(168,85,247,0.5)]">
                      <span className="material-symbols-outlined">location_on</span>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">Base HQ</p>
                      <p className="text-white text-base">Penedo, Brasil</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-black/60 backdrop-blur-xl p-8 rounded-xl border border-white/10 shadow-2xl relative cyber-border">
                <div className="absolute top-0 right-0 w-8 h-8 border-t border-r border-[#ccff00]/50 rounded-tr-xl"></div>
                <div className="absolute bottom-0 left-0 w-8 h-8 border-b border-l border-[#ccff00]/50 rounded-bl-xl"></div>
                <form className="space-y-6">
                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-cyan-400 mb-2 font-mono">Codinome</label>
                      <input className="w-full bg-white/5 border border-white/10 text-white text-sm rounded-sm px-4 py-3 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none transition-all placeholder:text-white/20 font-mono focus:shadow-[0_0_10px_rgba(34,211,238,0.2)]" placeholder="Ex: Agent Smith" type="text" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-cyan-400 mb-2 font-mono">Contato</label>
                      <input className="w-full bg-white/5 border border-white/10 text-white text-sm rounded-sm px-4 py-3 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none transition-all placeholder:text-white/20 font-mono focus:shadow-[0_0_10px_rgba(34,211,238,0.2)]" placeholder="email@secure.net" type="email" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-cyan-400 mb-2 font-mono">Transmissão</label>
                    <textarea className="w-full bg-white/5 border border-white/10 text-white text-sm rounded-sm px-4 py-3 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none transition-all placeholder:text-white/20 font-mono focus:shadow-[0_0_10px_rgba(34,211,238,0.2)]" placeholder="Digite sua mensagem encriptada..." rows={4}></textarea>
                  </div>
                  <div className="flex items-center gap-3 py-2">
                    <div className="h-px bg-white/10 flex-1 relative overflow-hidden">
                      <div className="absolute inset-0 bg-[#ccff00] w-full -translate-x-full animate-[shimmer_2s_infinite]"></div>
                    </div>
                    <span className="text-[10px] text-slate-500 uppercase font-mono tracking-wider">Aguardando Envio</span>
                    <div className="h-px bg-white/10 flex-1"></div>
                  </div>
                  <button className="w-full bg-[#ccff00] text-[#020617] font-black font-display uppercase tracking-wider py-4 rounded-sm hover:bg-white hover:shadow-[0_0_20px_rgba(204,255,0,0.4)] transition-all flex items-center justify-center gap-2 group text-lg">
                    Enviar Dados
                    <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform">send</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-white/10 py-16 bg-[#0a101f] relative overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(rgba(168,85,247,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(168,85,247,0.05)_1px,transparent_1px)] bg-[size:30px_30px] opacity-20 pointer-events-none"></div>
          <div className="container mx-auto px-6 relative z-10">
            <div className="grid md:grid-cols-4 gap-12 mb-12">
              <div className="col-span-1 md:col-span-2">
                <div className="flex items-center gap-3 mb-6">
                  <div className="text-[#a855f7] animate-pulse-slow">
                    <span className="material-symbols-outlined text-3xl font-bold">grid_view</span>
                  </div>
                  <h2 className="text-xl font-extrabold tracking-tighter font-display text-white uppercase">Eisenhower<span className="text-[#ccff00] text-glow-accent">.SYS</span></h2>
                </div>
                <p className="text-slate-500 max-w-sm mb-6 text-sm font-light font-mono">A próxima geração de gerenciamento tático de tarefas. Projetado para quem exige o máximo de produtividade e clareza mental.</p>
                <div className="flex gap-4">
                  <a className="size-10 rounded-sm border border-white/10 bg-white/5 flex items-center justify-center hover:bg-[#a855f7] hover:border-[#a855f7] hover:text-white transition-all text-slate-400 group hover:shadow-[0_0_15px_rgba(168,85,247,0.4)]" href="#">
                    <span className="material-symbols-outlined text-lg group-hover:animate-pulse">share</span>
                  </a>
                  <a className="size-10 rounded-sm border border-white/10 bg-white/5 flex items-center justify-center hover:bg-[#a855f7] hover:border-[#a855f7] hover:text-white transition-all text-slate-400 group hover:shadow-[0_0_15px_rgba(168,85,247,0.4)]" href="#">
                    <span className="material-symbols-outlined text-lg group-hover:animate-pulse">public</span>
                  </a>
                  <a className="size-10 rounded-sm border border-white/10 bg-white/5 flex items-center justify-center hover:bg-[#a855f7] hover:border-[#a855f7] hover:text-white transition-all text-slate-400 group hover:shadow-[0_0_15px_rgba(168,85,247,0.4)]" href="#">
                    <span className="material-symbols-outlined text-lg group-hover:animate-pulse">alternate_email</span>
                  </a>
                </div>
              </div>
              <div>
                <h4 className="font-bold mb-6 text-white font-mono uppercase text-sm tracking-wider border-b border-cyan-400/30 inline-block pb-1">Plataforma</h4>
                <ul className="space-y-3 text-slate-500 text-sm font-mono">
                  <li><a className="hover:text-cyan-400 transition-colors flex items-center gap-2 group" href="#"><span className="text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-5px] group-hover:translate-x-0">&gt;</span> Como Funciona</a></li>
                  <li><a className="hover:text-cyan-400 transition-colors flex items-center gap-2 group" href="#"><span className="text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-5px] group-hover:translate-x-0">&gt;</span> Recursos Táticos</a></li>
                  <li><a className="hover:text-cyan-400 transition-colors flex items-center gap-2 group" href="#"><span className="text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-5px] group-hover:translate-x-0">&gt;</span> API &amp; Integrações</a></li>
                  <li><a className="hover:text-cyan-400 transition-colors flex items-center gap-2 group" href="#"><span className="text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-5px] group-hover:translate-x-0">&gt;</span> Segurança</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-bold mb-6 text-white font-mono uppercase text-sm tracking-wider border-b border-cyan-400/30 inline-block pb-1">Corporação</h4>
                <ul className="space-y-3 text-slate-500 text-sm font-mono">
                  <li><a className="hover:text-cyan-400 transition-colors flex items-center gap-2 group" href="#"><span className="text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-5px] group-hover:translate-x-0">&gt;</span> Sobre Nós</a></li>
                  <li><a className="hover:text-cyan-400 transition-colors flex items-center gap-2 group" href="#"><span className="text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-5px] group-hover:translate-x-0">&gt;</span> Privacidade</a></li>
                  <li><a className="hover:text-cyan-400 transition-colors flex items-center gap-2 group" href="#"><span className="text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-5px] group-hover:translate-x-0">&gt;</span> Termos de Uso</a></li>
                  <li><a className="hover:text-cyan-400 transition-colors flex items-center gap-2 group" href="#"><span className="text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity translate-x-[-5px] group-hover:translate-x-0">&gt;</span> Contato</a></li>
                </ul>
              </div>
            </div>
            <div className="pt-8 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-4 text-[10px] text-slate-600 font-bold uppercase tracking-widest font-mono">
              <p>© 2026 Eisenhower.SYS Operações. Todos os direitos reservados.</p>
              <div className="flex gap-8">
                <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-[#ccff00] animate-pulse shadow-[0_0_8px_#ccff00]"></span> Versão 2.4.0-Stable</span>
                <span>Status: <span className="text-cyan-400">Operacional</span></span>
              </div>
            </div>
          </div>
        </footer>
      </main>
    </>
  );
};

export default Landing;
