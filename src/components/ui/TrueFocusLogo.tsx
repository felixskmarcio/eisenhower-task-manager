import React, { useEffect, useRef } from 'react';

/**
 * TrueFocusLogo — logotipo animado com efeito scanner, glitch e shimmer idle.
 * Adaptado de vanilla HTML/CSS/JS para React, sem dependências externas.
 */
const TrueFocusLogo: React.FC = () => {
    const logoRef = useRef<HTMLAnchorElement>(null);
    const textRef = useRef<HTMLSpanElement>(null);
    const scannerRef = useRef<HTMLDivElement>(null);
    const glowRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const logo = logoRef.current;
        const textEl = textRef.current;
        const scanner = scannerRef.current;
        const glowEl = glowRef.current;
        if (!logo || !textEl || !scanner || !glowEl) return;

        // ─── Divide "Eisenhower" em <span> por letra ───
        const word = 'Eisenhower';
        textEl.innerHTML = word
            .split('')
            .map((ch, i) => `<span class="tf-letter" data-i="${i}" style="--i:${i}">${ch}</span>`)
            .join('');
        const letterEls = [...textEl.querySelectorAll<HTMLElement>('.tf-letter')];

        // ─── Wave lift ───
        function runWave() {
            letterEls.forEach((el, i) => {
                setTimeout(() => {
                    el.style.transform = 'translateY(-6px) scale(1.08)';
                    el.style.color = '#ccff00';
                    el.style.filter = 'drop-shadow(0 0 8px rgba(204,255,0,0.8))';
                    setTimeout(() => {
                        el.style.transform = '';
                        el.style.color = '';
                        el.style.filter = '';
                    }, 280);
                }, i * 45);
            });
        }

        // ─── Scanner sweep ───
        let scanAnim = 0;
        function runScanner() {
            scanner.classList.remove('tf-scanner-idle');
            scanner.style.cssText = '';
            scanner.style.opacity = '1';
            scanner.style.width = '3px';
            scanner.style.background =
                'linear-gradient(to bottom, transparent 0%, #ccff00 40%, #ccff00 60%, transparent 100%)';
            scanner.style.left = '0px';

            let start: number | null = null;
            const dur = 420;
            const totalW = logo.offsetWidth;

            function step(ts: number) {
                if (!start) start = ts;
                const p = Math.min((ts - start) / dur, 1);
                scanner.style.left = p * (totalW + 4) + 'px';
                if (p < 1) {
                    scanAnim = requestAnimationFrame(step);
                } else {
                    scanner.style.opacity = '0';
                }
            }
            cancelAnimationFrame(scanAnim);
            scanAnim = requestAnimationFrame(step);
        }

        // ─── IDLE ambient ───
        function startIdle() {
            logo.classList.add('tf-idle-active');
            glowEl.classList.add('tf-glow-idle');
            textEl.classList.add('tf-text-idle');
            cancelAnimationFrame(scanAnim);
            scanner.style.cssText = '';
            scanner.classList.add('tf-scanner-idle');
        }

        function stopIdle() {
            logo.classList.remove('tf-idle-active');
            glowEl.classList.remove('tf-glow-idle');
            textEl.classList.remove('tf-text-idle');
            scanner.classList.remove('tf-scanner-idle');
            scanner.style.cssText = '';
            letterEls.forEach(el => {
                el.style.webkitTextFillColor = '';
                (el.style as any).backgroundClip = '';
                el.style.webkitBackgroundClip = '';
                el.style.background = '';
                el.style.color = '';
                el.style.animation = '';
            });
        }

        let idleTimer = 0;

        // ─── Hover ───
        function onMouseEnter() {
            clearTimeout(idleTimer);
            stopIdle();
            runScanner();
            setTimeout(runWave, 80);
        }

        // ─── Magnetic pull ───
        function onMouseMove(e: MouseEvent) {
            const rect = logo.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            letterEls.forEach(el => {
                const lRect = el.getBoundingClientRect();
                const lCenter = lRect.left + lRect.width / 2 - rect.left;
                const dist = Math.abs(mx - lCenter);
                const maxD = 90;
                if (dist < maxD) {
                    const strength = 1 - dist / maxD;
                    const pull = (mx - lCenter) * strength * 0.12;
                    const lift = strength * 5;
                    const sc = 1 + strength * 0.1;
                    el.style.transform = `translate(${pull}px, ${-lift}px) scale(${sc})`;
                    const pct = Math.round(30 + strength * 70);
                    el.style.color = `color-mix(in srgb, #ccff00 ${pct}%, #f0f4ee)`;
                    el.style.filter =
                        strength > 0.5
                            ? `drop-shadow(0 0 6px rgba(204,255,0,${strength * 0.6}))`
                            : '';
                } else {
                    el.style.transform = '';
                    el.style.color = '';
                    el.style.filter = '';
                }
            });
        }

        function onMouseLeave() {
            letterEls.forEach(el => {
                el.style.transform = '';
                el.style.color = '';
                el.style.filter = '';
            });
            cancelAnimationFrame(scanAnim);
            idleTimer = window.setTimeout(startIdle, 700);
        }

        // ─── Click: glitch burst ───
        function onClick(e: MouseEvent) {
            e.preventDefault();
            logo.classList.remove('tf-glitching');
            void logo.offsetWidth; // reflow para reiniciar animação
            logo.classList.add('tf-glitching');

            setTimeout(runScanner, 80);

            const center = Math.floor(letterEls.length / 2);
            letterEls.forEach((el, i) => {
                const dist = Math.abs(i - center);
                setTimeout(() => {
                    el.style.transform = 'scale(0.75)';
                    el.style.filter = 'blur(2px)';
                    setTimeout(() => {
                        el.style.transform = 'scale(1.15)';
                        el.style.filter = '';
                        el.style.color = '#ccff00';
                        setTimeout(() => {
                            el.style.transform = '';
                            el.style.color = '';
                        }, 200);
                    }, 80);
                }, dist * 40);
            });

            setTimeout(() => logo.classList.remove('tf-glitching'), 320);
        }

        // ─── Teclado ───
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                logo.click();
            }
        }

        logo.addEventListener('mouseenter', onMouseEnter);
        logo.addEventListener('mousemove', onMouseMove);
        logo.addEventListener('mouseleave', onMouseLeave);
        logo.addEventListener('click', onClick);
        logo.addEventListener('keydown', onKeyDown);

        const initTimer = window.setTimeout(startIdle, 400);

        return () => {
            logo.removeEventListener('mouseenter', onMouseEnter);
            logo.removeEventListener('mousemove', onMouseMove);
            logo.removeEventListener('mouseleave', onMouseLeave);
            logo.removeEventListener('click', onClick);
            logo.removeEventListener('keydown', onKeyDown);
            clearTimeout(idleTimer);
            clearTimeout(initTimer);
            cancelAnimationFrame(scanAnim);
        };
    }, []);

    return (
        <>
            {/* ── Estilos locais (injeção única no DOM) ── */}
            <style>{`
        /* ── Letras individuais ── */
        .tf-letter {
          display: inline-block;
          position: relative;
          transition:
            color 0.15s ease,
            transform 0.3s cubic-bezier(0.34,1.56,0.64,1),
            filter 0.2s ease;
        }

        /* ── Scanner sweep ── */
        .tf-scanner {
          position: absolute;
          top: 0; left: 0;
          width: 3px;
          height: 100%;
          background: linear-gradient(to bottom,
            transparent 0%, #ccff00 40%, #ccff00 60%, transparent 100%);
          filter: blur(1px);
          opacity: 0;
          z-index: 5;
          pointer-events: none;
          transition: opacity 0.1s;
        }

        @keyframes tf-idle-scan {
          0%   { left: -4px; opacity: 0; }
          4%   { opacity: 0.3; }
          96%  { opacity: 0.15; }
          100% { left: 105%; opacity: 0; }
        }

        .tf-scanner-idle {
          animation: tf-idle-scan 4.5s linear infinite;
          opacity: 0 !important;
          width: 2px !important;
          filter: blur(1.5px) !important;
          background: linear-gradient(to bottom,
            transparent 0%,
            rgba(204,255,0,0.5) 40%,
            rgba(204,255,0,0.5) 60%,
            transparent 100%) !important;
          left: 0 !important;
        }

        /* ── Glow blob ── */
        .tf-glow {
          position: absolute;
          inset: -8px;
          border-radius: 10px;
          background: rgba(204,255,0,0.15);
          filter: blur(18px);
          opacity: 0;
          z-index: 1;
          pointer-events: none;
          transition: opacity 0.4s ease;
        }

        @keyframes tf-idle-breathe {
          0%, 100% { opacity: 0.18; transform: scale(1); }
          50%       { opacity: 0.32; transform: scale(1.06); }
        }

        .tf-glow-idle {
          opacity: 0.18 !important;
          animation: tf-idle-breathe 3.8s ease-in-out infinite;
        }

        /* ── Corners ── */
        .tf-corner {
          position: absolute;
          width: 12px;
          height: 12px;
          border-color: #ccff00;
          border-style: solid;
          opacity: 0;
          transition: opacity 0.3s ease, transform 0.4s cubic-bezier(0.34,1.56,0.64,1);
        }
        .tf-corner--tl { top: -2px;  left: -2px;  border-width: 2px 0 0 2px; border-radius: 3px 0 0 0;   transform: translate(6px,  6px); }
        .tf-corner--tr { top: -2px;  right: -2px; border-width: 2px 2px 0 0; border-radius: 0 3px 0 0;   transform: translate(-6px, 6px); }
        .tf-corner--bl { bottom: -2px; left: -2px;  border-width: 0 0 2px 2px; border-radius: 0 0 0 3px; transform: translate(6px, -6px); }
        .tf-corner--br { bottom: -2px; right: -2px; border-width: 0 2px 2px 0; border-radius: 0 0 3px 0; transform: translate(-6px,-6px); }

        .true-focus-logo:hover .tf-corner { opacity: 1; transform: translate(0,0); }

        @keyframes tf-corner-pulse {
          0%, 100% { opacity: 0.2; }
          50%       { opacity: 0.55; }
        }

        .tf-idle-active .tf-corner {
          opacity: 0.2;
          transform: translate(0, 0);
          animation: tf-corner-pulse 3s ease-in-out infinite;
        }
        .tf-idle-active .tf-corner--tl { animation-delay: 0s; }
        .tf-idle-active .tf-corner--tr { animation-delay: 0.75s; }
        .tf-idle-active .tf-corner--bl { animation-delay: 1.5s; }
        .tf-idle-active .tf-corner--br { animation-delay: 2.25s; }

        /* ── Shimmer idle nas letras ── */
        @keyframes tf-idle-shimmer {
          0%   { background-position: -200% center; }
          100% { background-position:  200% center; }
        }

        .tf-text-idle .tf-letter {
          background: linear-gradient(
            90deg,
            #f0f4ee 0%, #f0f4ee 30%, #ccff00 50%, #f0f4ee 70%, #f0f4ee 100%
          );
          background-size: 400% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          color: transparent !important;
          animation: tf-idle-shimmer 5.5s linear infinite;
        }

        .tf-text-idle .tf-letter:nth-child(1)  { animation-delay: 0s; }
        .tf-text-idle .tf-letter:nth-child(2)  { animation-delay: 0.18s; }
        .tf-text-idle .tf-letter:nth-child(3)  { animation-delay: 0.36s; }
        .tf-text-idle .tf-letter:nth-child(4)  { animation-delay: 0.54s; }
        .tf-text-idle .tf-letter:nth-child(5)  { animation-delay: 0.72s; }
        .tf-text-idle .tf-letter:nth-child(6)  { animation-delay: 0.90s; }
        .tf-text-idle .tf-letter:nth-child(7)  { animation-delay: 1.08s; }
        .tf-text-idle .tf-letter:nth-child(8)  { animation-delay: 1.26s; }
        .tf-text-idle .tf-letter:nth-child(9)  { animation-delay: 1.44s; }
        .tf-text-idle .tf-letter:nth-child(10) { animation-delay: 1.62s; }

        /* ── Glitch no click ── */
        @keyframes tf-glitch-1 {
          0%,100% { clip-path: inset(0 0 85% 0); transform: translateX(0); }
          20%     { clip-path: inset(10% 0 70% 0); transform: translateX(-3px); }
          40%     { clip-path: inset(50% 0 30% 0); transform: translateX(3px); }
          60%     { clip-path: inset(30% 0 50% 0); transform: translateX(-2px); }
          80%     { clip-path: inset(70% 0 10% 0); transform: translateX(2px); }
        }

        @keyframes tf-glitch-2 {
          0%,100% { clip-path: inset(85% 0 0 0); transform: translateX(0); }
          20%     { clip-path: inset(70% 0 10% 0); transform: translateX(3px); }
          40%     { clip-path: inset(30% 0 50% 0); transform: translateX(-2px); }
          60%     { clip-path: inset(50% 0 30% 0); transform: translateX(2px); }
          80%     { clip-path: inset(10% 0 70% 0); transform: translateX(-3px); }
        }

        .tf-ghost {
          position: absolute;
          inset: 0;
          pointer-events: none;
          font-size: inherit;
          font-weight: inherit;
          letter-spacing: inherit;
          text-transform: inherit;
          opacity: 0;
          z-index: 9;
          white-space: nowrap;
          display: flex;
          align-items: center;
          padding: 6px 10px;
        }
        .tf-ghost-1 { color: #ff4060; }
        .tf-ghost-2 { color: #ccff00; }

        .tf-glitching .tf-ghost-1 {
          opacity: 0.7;
          animation: tf-glitch-1 0.3s steps(1) forwards;
        }
        .tf-glitching .tf-ghost-2 {
          opacity: 0.7;
          animation: tf-glitch-2 0.3s steps(1) forwards;
        }
      `}</style>

            <a
                ref={logoRef}
                className="true-focus-logo"
                href="#"
                tabIndex={0}
                aria-label="Eisenhower"
                style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '6px 10px',
                    cursor: 'pointer',
                    textDecoration: 'none',
                }}
            >
                {/* Camadas fantasmas para glitch */}
                <div className="tf-ghost tf-ghost-1" aria-hidden="true">Eisenhower</div>
                <div className="tf-ghost tf-ghost-2" aria-hidden="true">Eisenhower</div>

                {/* Texto principal — dividido em letras via useEffect */}
                <span
                    ref={textRef}
                    style={{
                        position: 'relative',
                        fontSize: 'clamp(16px, 2.5vw, 20px)',
                        fontWeight: 800,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color: '#f0f4ee',
                        zIndex: 10,
                    }}
                />

                {/* Glow */}
                <div ref={glowRef} className="tf-glow" />

                {/* Scanner */}
                <div ref={scannerRef} className="tf-scanner" />

                {/* Cantos */}
                <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8 }}>
                    <div className="tf-corner tf-corner--tl" />
                    <div className="tf-corner tf-corner--tr" />
                    <div className="tf-corner tf-corner--bl" />
                    <div className="tf-corner tf-corner--br" />
                </div>
            </a>
        </>
    );
};

export default TrueFocusLogo;
