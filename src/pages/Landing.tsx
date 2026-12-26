import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useLenis } from '@studio-freight/react-lenis';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist/600.css';
import '@/styles/fibres.css';
import { FibreEngine } from '@/components/landing/fibres/engine';
import { STORY_UNITS, sToTau, tauToS, tracks as T, ss } from '@/components/landing/fibres/story';

/* ───────────────────────── scramble de texto ───────────────────────── */

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%&*+=<>/';
const PER_CHAR = 0.028;
const LINE_DELAY = 0.27;

class Scramble {
  private start: number | null = null;
  private done = false;
  private last = 0;
  constructor(private el: HTMLElement, private lines: string[], private delay = 0, private instant = false) {}

  reset() {
    this.start = null;
    this.done = false;
    this.el.innerHTML = '';
  }
  trigger(now: number) {
    if (this.start === null) { this.start = now + this.delay; this.done = false; }
  }
  get active() { return this.start !== null; }
  tick(now: number) {
    if (this.start === null || this.done) return;
    const e = now - this.start;
    if (e < 0) return;
    const total = this.lines.reduce((a, l, i) => Math.max(a, i * LINE_DELAY + l.length * PER_CHAR), 0);
    if (this.instant || e >= total) {
      this.el.innerHTML = this.lines.map(escapeHtml).join('<br>');
      this.done = true;
      return;
    }
    if (now - this.last < 0.03) return;
    this.last = now;
    this.el.innerHTML = this.lines.map((l, li) => {
      const n = Math.floor((e - li * LINE_DELAY) / PER_CHAR);
      if (n <= 0 && e < li * LINE_DELAY) return '<span class="fib-u">' + rnd(l) + '</span>';
      const k = Math.max(0, Math.min(l.length, n));
      return escapeHtml(l.slice(0, k)) + '<span class="fib-u">' + rnd(l.slice(k)) + '</span>';
    }).join('<br>');
  }
}
function rnd(s: string) {
  let o = '';
  for (const ch of s) o += ch === ' ' ? ' ' : escapeHtml(GLYPHS[(Math.random() * GLYPHS.length) | 0]);
  return o;
}
function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ───────────────────────── página ───────────────────────── */

const HERO_H1 = ['Prioridades claras,', 'foco de águia'];
const B_H2 = ['Uma matriz.', 'Todas as decisões.'];
const C_H2 = ['O futuro da sua rotina', 'começa aqui'];

const Landing = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lenis = useLenis();

  // Lenis (global no app) duplicaria a suavização exponencial desta página.
  useEffect(() => {
    if (!lenis) return;
    // O tipo do Lenis não declara `options`, mas a instância tem.
    const { options } = lenis as unknown as { options: { smoothWheel?: boolean } };
    const prev = options.smoothWheel;
    options.smoothWheel = false;
    return () => { options.smoothWheel = prev; };
  }, [lenis]);

  useEffect(() => {
    const stage = stageRef.current!;
    const canvas = canvasRef.current!;
    const q = <E extends HTMLElement>(s: string) => stage.querySelector(s) as E;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const qs = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
    const forced = qs?.get('tau') ?? null;
    const forcedIntro = qs?.get('intro');

    const engine = new FibreEngine(canvas);
    const track = document.getElementById('fib-track')!;

    // elementos
    const nav = q('.fib-nav');
    const heroEl = q('.fib-hero');
    const heroEyebrow = q('.fib-hero .fib-eyebrow-t');
    const heroH1 = q('.fib-hero h1');
    const heroP = q('.fib-hero p');
    const heroPill = q('.fib-btn-primary');
    const heroDemo = q('.fib-btn-ghost');
    const bEl = q('.fib-b');
    const bEy = q('.fib-b .fib-eyebrow-t');
    const bH = q('.fib-b h2');
    const bP = q('.fib-b p');
    const cEl = q('.fib-c');
    const cEy = q('.fib-c .fib-eyebrow-t');
    const cH = q('.fib-c h2');
    const dash = q('.fib-dash');

    const sc = {
      heroEy: new Scramble(heroEyebrow, ['MATRIZ DE EISENHOWER'], 0.13, reduce),
      heroH: new Scramble(heroH1, HERO_H1, 0.13, reduce),
      bEy: new Scramble(bEy, ['SOBRE A PLATAFORMA'], 0, reduce),
      bH: new Scramble(bH, B_H2, 0, reduce),
      cEy: new Scramble(cEy, ['A SOLUÇÃO'], 0, reduce),
      cH: new Scramble(cH, C_H2, 0, reduce),
    };

    let K = 0.22 * window.innerHeight;
    const setSize = () => {
      K = 0.22 * window.innerHeight;
      track.style.height = `${STORY_UNITS * K + window.innerHeight}px`;
    };
    setSize();
    const onResize = () => { setSize(); engine.resize(); };
    window.addEventListener('resize', onResize);

    const t0 = performance.now() / 1000;
    let last = t0;
    let sSm = window.scrollY / K;
    let raf = 0;
    let bOn = false, cOn = false;
    let bAt = 0, cAt = 0;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const now = performance.now() / 1000;
      const dt = Math.min(0.1, now - last);
      last = now;
      const time = now - t0;
      const intro = reduce ? 99 : forcedIntro ? parseFloat(forcedIntro) : time;
      const portrait = window.innerWidth <= 820 || window.innerWidth / window.innerHeight < 1;

      const target = window.scrollY / K;
      sSm = reduce ? target : target + (sSm - target) * Math.exp(-dt / 0.15);
      const tau = forced ? parseFloat(forced) : sToTau(sSm);

      // intro do hero (relógio)
      const fade = (a: number, b: number) => (reduce ? 1 : ss(a, b, time));
      nav.style.opacity = String(fade(0.067, 0.13));
      sc.heroEy.trigger(now - (reduce ? 99 : 0));
      sc.heroH.trigger(now);
      heroP.style.opacity = String(fade(0.97, 1.3));
      heroDemo.style.opacity = String(fade(1.17, 1.3));
      const wipe = reduce ? 1 : 1 - Math.pow(1 - ss(0.83, 1.13, time) , 3);
      heroPill.style.clipPath = `inset(0 ${(1 - wipe) * 100}% 0 0 round 999px)`;

      // hero sobe e some
      const ho = ss(3.6, 3.95, tau);
      heroEl.style.transform = `translate3d(0, ${-75 * ho}vh, 0)`;
      heroEl.style.opacity = String(1 - ho);
      heroEl.style.pointerEvents = ho > 0.5 ? 'none' : 'auto';

      // seção B
      if (tau >= 4.8 && !bOn) { bOn = true; bAt = now; sc.bEy.trigger(now); sc.bH.trigger(now); }
      if (tau < 4.8 && bOn) { bOn = false; sc.bEy.reset(); sc.bH.reset(); }
      const bo = ss(7.0, 7.9, tau);
      bEl.style.opacity = bOn ? String(1 - bo) : '0';
      bEl.style.transform = `translate3d(0, ${-bo * 30}vh, 0)`;
      bP.style.opacity = bOn ? String(reduce ? 1 : ss(0, 0.35, now - bAt)) : '0';

      // seção C
      if (tau >= 14.0 && !cOn) { cOn = true; cAt = now; sc.cEy.trigger(now); sc.cH.trigger(now); }
      if (tau < 14.0 && cOn) { cOn = false; sc.cEy.reset(); sc.cH.reset(); }
      const co = ss(15.75, 16.45, tau);
      cEl.style.opacity = cOn ? String(1 - co) : '0';
      cEl.style.transform = `translate3d(0, ${-co * 30}vh, 0)`;
      void cAt;

      Object.values(sc).forEach((s) => s.tick(now));

      // dashboard
      const df = T.dashFade(tau);
      dash.style.opacity = String(df);
      dash.style.visibility = df < 0.005 ? 'hidden' : 'visible';
      dash.style.pointerEvents = df > 0.9 ? 'auto' : 'none';
      dash.style.setProperty('--rise', String(1 - T.dashRise(tau)));
      dash.style.setProperty('--tilt', `${48 * (1 - T.dashTilt(tau))}deg`);

      engine.frame({ tau, time, intro, portrait });
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      engine.dispose();
    };
  }, []);

  const goTau = (tau: number) => {
    const K = 0.22 * window.innerHeight;
    window.scrollTo({ top: tauToS(tau) * K, behavior: 'smooth' });
  };

  return (
    <div className="fib-root">
      <div id="fib-track" aria-hidden="true" />
      <div id="fib-stage" ref={stageRef} role="main">
        <canvas ref={canvasRef} className="fib-canvas" aria-hidden="true" />

        {/* NAV */}
        <div className="fib-nav" style={{ opacity: 0 }}>
          <a className="fib-logo" href="/" aria-label="Task Eagle Eye">
            <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true">
              <defs>
                <linearGradient id="fibLogo" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f4d898" />
                  <stop offset="1" stopColor="#c8913f" />
                </linearGradient>
              </defs>
              <path d="M2 21 L8 1 H12 L6 21Z" fill="url(#fibLogo)" />
              <path d="M9 21 L15 1 H19 L13 21Z" fill="url(#fibLogo)" />
              <path d="M16 21 L22 1 H26 L20 21Z" fill="url(#fibLogo)" opacity=".8" />
            </svg>
            <span>Task Eagle Eye</span>
          </a>
          <div className="fib-links" role="navigation" aria-label="Seções">
            <button onClick={() => goTau(5.0)}>Matriz</button>
            <button onClick={() => goTau(10.4)}>Fluxo</button>
            <button onClick={() => goTau(14.4)}>Foco</button>
            <button onClick={() => goTau(22.6)}>Painel</button>
          </div>
          <Link to="/login" className="fib-cta-nav">Entrar</Link>
        </div>

        {/* HERO */}
        <section className="fib-hero" aria-label="Apresentação">
          <div className="fib-eyebrow"><i /><span className="fib-eyebrow-t" /></div>
          <h1 aria-label={HERO_H1.join(' ')} />
          <p style={{ opacity: 0 }}>
            Classifique cada tarefa por urgência e importância, decida o que fazer agora e execute com foco.
            Sem improviso, sem ruído.
          </p>
          <div className="fib-btns">
            <Link to="/login" className="fib-btn-primary" style={{ clipPath: 'inset(0 100% 0 0)' }}>
              <span>Começar agora</span><b>+</b>
            </Link>
            <button className="fib-btn-ghost" style={{ opacity: 0 }} onClick={() => goTau(5.0)}>Como funciona</button>
          </div>
        </section>

        {/* SEÇÃO B */}
        <section className="fib-b" style={{ opacity: 0 }}>
          <div className="fib-eyebrow"><i /><span className="fib-eyebrow-t" /></div>
          <h2 aria-label={B_H2.join(' ')} />
          <p style={{ opacity: 0 }}>
            Cada tarefa ganha um quadrante: fazer agora, agendar, delegar ou eliminar. Você enxerga o que
            importa e o resto deixa de competir pela sua atenção.
          </p>
        </section>

        {/* SEÇÃO C */}
        <section className="fib-c" style={{ opacity: 0 }}>
          <div className="fib-eyebrow"><i /><span className="fib-eyebrow-t" /></div>
          <h2 aria-label={C_H2.join(' ')} />
        </section>

        {/* DASHBOARD */}
        <div className="fib-dash" style={{ opacity: 0, visibility: 'hidden' }} aria-label="Prévia do painel (dados ilustrativos)">
          <div className="fib-side">
            <div className="fib-side-i on">Painel</div>
            <div className="fib-side-i">Matriz</div>
            <div className="fib-side-i">Produtividade</div>
            <div className="fib-side-i">Tags</div>
            <div className="fib-side-i">Configurações</div>
          </div>
          <div className="fib-main">
            <div className="fib-kpis">
              <div><small>Fazer agora</small><strong>4</strong><em>Hoje</em></div>
              <div><small>Agendar</small><strong>7</strong></div>
              <div><small>Delegar</small><strong>3</strong></div>
              <div><small>Eliminar</small><strong>2</strong><em>Revisar</em></div>
            </div>
            <div className="fib-pay">
              <div><small>Em foco agora</small><strong>Fechar relatório trimestral</strong></div>
              <Link to="/login">Iniciar foco →</Link>
            </div>
            <div className="fib-row">
              <div className="fib-card">
                <h4>Carga da semana</h4>
                <div className="fib-bars">
                  {[86, 58, 36, 24, 14].map((v, i) => (
                    <div key={i}><span style={{ height: `${v}%` }} /><small>{['Seg', 'Ter', 'Qua', 'Qui', 'Sex'][i]}</small></div>
                  ))}
                </div>
              </div>
              <div className="fib-card">
                <h4>Atividade recente</h4>
                <ul>
                  <li><b>Revisar proposta do cliente</b><small>Movida para Fazer agora</small></li>
                  <li><b>Reunião semanal</b><small>Sincronizada com o Google Calendar</small></li>
                </ul>
              </div>
            </div>
            <h4 className="fib-opp-h">Quadrantes</h4>
            <div className="fib-opps">
              <div><b>Fazer agora</b><small>Urgente e importante</small><strong>4 tarefas</strong></div>
              <div><b>Agendar</b><small>Importante, sem urgência</small><strong>7 tarefas</strong></div>
              <div><b>Delegar</b><small>Urgente, menos importante</small><strong>3 tarefas</strong></div>
              <div><b>Eliminar</b><small>Nem urgente, nem importante</small><strong>2 tarefas</strong></div>
            </div>
            <p className="fib-note">Dados ilustrativos.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Landing;
