import React, { useEffect, useRef } from "react";
import "./TrueFocus.css";

interface TrueFocusProps {
    sentence?: string;
    manualMode?: boolean;
}

const TrueFocus: React.FC<TrueFocusProps> = ({
    sentence = "Eisenhower",
}) => {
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

        const letterEls = Array.from(textEl.querySelectorAll(".tf-letter")) as HTMLElement[];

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

        let scanAnim: number;
        function runScanner() {
            scanner!.classList.remove('idle');
            scanner!.style.animation = 'none';
            scanner!.style.opacity = '1';
            scanner!.style.width = '3px';
            scanner!.style.background = 'linear-gradient(to bottom, transparent 0%, #ccff00 40%, #ccff00 60%, transparent 100%)';
            scanner!.style.left = '0px';

            let start: number | null = null;
            const dur = 420;
            const totalW = logo!.offsetWidth;

            function step(ts: number) {
                if (!start) start = ts;
                const p = Math.min((ts - start) / dur, 1);
                scanner!.style.left = (p * (totalW + 4)) + 'px';
                if (p < 1) {
                    scanAnim = requestAnimationFrame(step);
                } else {
                    scanner!.style.opacity = '0';
                }
            }
            cancelAnimationFrame(scanAnim);
            scanAnim = requestAnimationFrame(step);
        }

        function startIdle() {
            logo!.classList.add('idle-active');
            glowEl!.classList.add('idle');
            textEl!.classList.add('idle');
            cancelAnimationFrame(scanAnim);
            scanner!.style.cssText = '';
            scanner!.classList.add('idle');
        }

        function stopIdle() {
            logo!.classList.remove('idle-active');
            glowEl!.classList.remove('idle');
            textEl!.classList.remove('idle');
            scanner!.classList.remove('idle');
            scanner!.style.cssText = '';
            letterEls.forEach(el => {
                el.style.webkitTextFillColor = '';
                el.style.backgroundClip = '';
                (el.style as any).WebkitBackgroundClip = '';
                el.style.background = '';
                el.style.color = '';
                el.style.animation = '';
            });
        }

        let idleTimer: ReturnType<typeof setTimeout>;

        const handleMouseEnter = () => {
            clearTimeout(idleTimer);
            stopIdle();
            runScanner();
            setTimeout(runWave, 80);
        };

        const handleMouseMove = (e: MouseEvent) => {
            const rect = logo!.getBoundingClientRect();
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
                    el.style.color = `color-mix(in srgb, var(--acid) ${pct}%, var(--white))`;
                    el.style.filter = strength > 0.5 ? `drop-shadow(0 0 6px rgba(204,255,0,${strength * 0.6}))` : '';
                } else {
                    el.style.transform = '';
                    el.style.color = '';
                    el.style.filter = '';
                }
            });
        };

        const handleMouseLeave = () => {
            letterEls.forEach(el => {
                el.style.transform = '';
                el.style.color = '';
                el.style.filter = '';
            });
            cancelAnimationFrame(scanAnim);
            idleTimer = setTimeout(startIdle, 700);
        };

        const handleClick = (e: MouseEvent) => {
            e.preventDefault();
            logo!.classList.remove('glitching');
            void logo!.offsetWidth;
            logo!.classList.add('glitching');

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

            setTimeout(() => logo!.classList.remove('glitching'), 320);
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                logo!.click();
            }
        };

        logo.addEventListener('mouseenter', handleMouseEnter);
        logo.addEventListener('mousemove', handleMouseMove as any);
        logo.addEventListener('mouseleave', handleMouseLeave);
        logo.addEventListener('click', handleClick as any);
        logo.addEventListener('keydown', handleKeyDown as any);

        idleTimer = setTimeout(startIdle, 400);

        return () => {
            logo.removeEventListener('mouseenter', handleMouseEnter);
            logo.removeEventListener('mousemove', handleMouseMove as any);
            logo.removeEventListener('mouseleave', handleMouseLeave);
            logo.removeEventListener('click', handleClick as any);
            logo.removeEventListener('keydown', handleKeyDown as any);
            clearTimeout(idleTimer);
            cancelAnimationFrame(scanAnim);
        };
    }, []);

    const chars = sentence.split("");

    return (
        <div className="demo-grid" style={{ padding: 0, gap: 0 }}>
            {/* ══ THE COMPONENT ══ */}
            <a className="true-focus" href="#" ref={logoRef} tabIndex={0} aria-label={sentence}>
                {/* Ghost layers for glitch */}
                <div className="true-focus__glitch-1" aria-hidden="true">{sentence}</div>
                <div className="true-focus__glitch-2" aria-hidden="true">{sentence}</div>

                {/* Main text (split into spans by JS) */}
                <span className="true-focus__text" id="logo-text" ref={textRef}>
                    {chars.map((ch, i) => (
                        <span key={i} className="tf-letter" data-i={i} style={{ "--i": i } as any}>
                            {ch}
                        </span>
                    ))}
                </span>

                {/* Glow */}
                <div className="true-focus__glow" ref={glowRef}></div>

                {/* Scanner */}
                <div className="true-focus__scanner" id="scanner" ref={scannerRef}></div>

                {/* Corner brackets */}
                <div className="true-focus__corners">
                    <div className="true-focus__corner true-focus__corner--tl"></div>
                    <div className="true-focus__corner true-focus__corner--tr"></div>
                    <div className="true-focus__corner true-focus__corner--bl"></div>
                    <div className="true-focus__corner true-focus__corner--br"></div>
                </div>
            </a>
        </div>
    );
};

export default TrueFocus;
