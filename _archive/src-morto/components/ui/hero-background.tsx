import React, { useEffect, useRef } from 'react';

interface Particle {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    radius: number;
    color: string;
    opacity: number;
}

export function HeroBackground() {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Cores do tema
        const COLORS = ['#8251EE', '#7C3AED', '#A855F7', '#ccff00', '#38BDF8'];

        let animationId: number;
        let particles: Particle[] = [];
        const PARTICLE_COUNT = 90;
        const FOV = 400; // field of view para projeção 3D

        const resize = () => {
            canvas.width = canvas.offsetWidth;
            canvas.height = canvas.offsetHeight;
        };

        const createParticles = () => {
            particles = [];
            for (let i = 0; i < PARTICLE_COUNT; i++) {
                particles.push({
                    x: (Math.random() - 0.5) * 900,
                    y: (Math.random() - 0.5) * 900,
                    z: Math.random() * 600,
                    vx: (Math.random() - 0.5) * 0.3,
                    vy: (Math.random() - 0.5) * 0.3,
                    vz: -0.4 - Math.random() * 0.6,
                    radius: 1.5 + Math.random() * 2.5,
                    color: COLORS[Math.floor(Math.random() * COLORS.length)],
                    opacity: 0.4 + Math.random() * 0.6,
                });
            }
        };

        const project = (x: number, y: number, z: number, w: number, h: number) => {
            const scale = FOV / (FOV + z);
            return {
                sx: x * scale + w / 2,
                sy: y * scale + h / 2,
                scale,
            };
        };

        // Linhas de conexão (grade-like)
        const drawConnections = (w: number, h: number) => {
            const visible = particles.filter((p) => p.z > -200 && p.z < 600);
            const MAX_DIST = 140;

            for (let i = 0; i < visible.length; i++) {
                for (let j = i + 1; j < visible.length; j++) {
                    const a = visible[i];
                    const b = visible[j];
                    const dx = a.x - b.x;
                    const dy = a.y - b.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);

                    if (dist < MAX_DIST) {
                        const pa = project(a.x, a.y, a.z, w, h);
                        const pb = project(b.x, b.y, b.z, w, h);
                        const alpha = (1 - dist / MAX_DIST) * 0.18;

                        ctx.beginPath();
                        ctx.moveTo(pa.sx, pa.sy);
                        ctx.lineTo(pb.sx, pb.sy);
                        ctx.strokeStyle = `rgba(130, 81, 238, ${alpha})`;
                        ctx.lineWidth = 0.5;
                        ctx.stroke();
                    }
                }
            }
        };

        // Esferas flutuantes grandes (decorativas)
        const ORB_COUNT = 3;
        const orbs = Array.from({ length: ORB_COUNT }, (_, i) => ({
            x: (Math.random() - 0.5) * 600,
            y: (Math.random() - 0.5) * 400,
            z: 50 + i * 120,
            r: 40 + i * 20,
            phase: Math.random() * Math.PI * 2,
            speed: 0.003 + Math.random() * 0.003,
            color: i % 2 === 0 ? '130,81,238' : '56,189,248',
        }));

        let tick = 0;

        const drawOrbs = (w: number, h: number) => {
            orbs.forEach((orb) => {
                const floatY = orb.y + Math.sin(tick * orb.speed + orb.phase) * 18;
                const { sx, sy, scale } = project(orb.x, floatY, orb.z, w, h);
                const screenR = orb.r * scale;

                // Glow externo
                const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, screenR * 3.5);
                glow.addColorStop(0, `rgba(${orb.color}, 0.12)`);
                glow.addColorStop(1, `rgba(${orb.color}, 0)`);
                ctx.beginPath();
                ctx.arc(sx, sy, screenR * 3.5, 0, Math.PI * 2);
                ctx.fillStyle = glow;
                ctx.fill();

                // Esfera principal
                const gradient = ctx.createRadialGradient(
                    sx - screenR * 0.3,
                    sy - screenR * 0.3,
                    screenR * 0.1,
                    sx,
                    sy,
                    screenR
                );
                gradient.addColorStop(0, `rgba(${orb.color}, 0.35)`);
                gradient.addColorStop(0.6, `rgba(${orb.color}, 0.1)`);
                gradient.addColorStop(1, `rgba(${orb.color}, 0)`);
                ctx.beginPath();
                ctx.arc(sx, sy, screenR, 0, Math.PI * 2);
                ctx.fillStyle = gradient;
                ctx.fill();

                // Borda wireframe
                ctx.beginPath();
                ctx.arc(sx, sy, screenR, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(${orb.color}, 0.25)`;
                ctx.lineWidth = 0.8;
                ctx.stroke();
            });
        };

        const draw = () => {
            const w = canvas.width;
            const h = canvas.height;

            ctx.clearRect(0, 0, w, h);
            tick++;

            drawConnections(w, h);
            drawOrbs(w, h);

            // Partículas individuais
            particles.forEach((p) => {
                p.x += p.vx;
                p.y += p.vy;
                p.z += p.vz;

                // Recicla as partículas
                if (p.z < -200) {
                    p.z = 600;
                    p.x = (Math.random() - 0.5) * 900;
                    p.y = (Math.random() - 0.5) * 900;
                }

                if (p.z > 600) p.z = -100;

                const { sx, sy, scale } = project(p.x, p.y, p.z, w, h);
                const r = Math.max(0.3, p.radius * scale);
                const alpha = Math.min(p.opacity, scale * p.opacity);

                // Glow suave das partículas
                const grd = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3);
                grd.addColorStop(0, `${p.color}${Math.round(alpha * 80).toString(16).padStart(2, '0')}`);
                grd.addColorStop(1, `${p.color}00`);
                ctx.beginPath();
                ctx.arc(sx, sy, r * 3, 0, Math.PI * 2);
                ctx.fillStyle = grd;
                ctx.fill();

                ctx.beginPath();
                ctx.arc(sx, sy, r, 0, Math.PI * 2);
                ctx.fillStyle = `${p.color}${Math.round(alpha * 200).toString(16).padStart(2, '0')}`;
                ctx.fill();
            });

            animationId = requestAnimationFrame(draw);
        };

        resize();
        createParticles();
        draw();

        const resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(canvas);

        return () => {
            cancelAnimationFrame(animationId);
            resizeObserver.disconnect();
        };
    }, []);

    return (
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
            {/* Canvas de partículas/esferas 3D */}
            <canvas
                ref={canvasRef}
                className="absolute inset-0 w-full h-full"
                style={{ opacity: 0.9 }}
            />

            {/* Diffuse Center Glows */}
            <div className="absolute inset-0 pointer-events-none z-10">
                {/* Grid sutil */}
                <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_30%,transparent_100%)]" />

                {/* Glow roxo difuso esquerda */}
                <div className="absolute top-[40%] left-1/3 -translate-y-1/2 -translate-x-1/2 w-[40vw] h-[40vw] max-w-[600px] max-h-[600px] bg-[#7C3AED]/20 blur-[120px] rounded-full mix-blend-screen opacity-50 animate-pulse" />

                {/* Glow azul difuso direita */}
                <div className="absolute top-[60%] right-1/3 -translate-y-1/2 translate-x-1/2 w-[40vw] h-[40vw] max-w-[600px] max-h-[600px] bg-[#38BDF8]/12 blur-[120px] rounded-full mix-blend-screen opacity-30 animate-pulse" />

                {/* Vignette */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_30%,rgba(11,15,26,0.95)_100%)]" />

                {/* Fade para a próxima section */}
                <div className="absolute bottom-0 left-0 w-full h-40 bg-gradient-to-t from-[#0B0F1A] to-transparent" />
            </div>
        </div>
    );
}
