import { useEffect, useRef } from 'react';

// Usa 1 a cada 5 frames para performance (202 → ~41 frames efetivos)
const TOTAL_FRAMES = 202;
const FRAME_STEP = 5;
const FPS = 10;
const BASE_PATH = '/background/3141210-uhd_3840_2160_25fps_';

function getFrameIndices(): number[] {
    const indices: number[] = [];
    for (let i = 0; i < TOTAL_FRAMES; i += FRAME_STEP) {
        indices.push(i);
    }
    return indices;
}

function formatFrame(n: number): string {
    return n.toString().padStart(3, '0');
}

// Extensão dos frames de background
const FRAME_EXT = '.webp';

const AnimatedBackground = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const framesRef = useRef<HTMLImageElement[]>([]);
    const currentFrameRef = useRef(0);
    const animationIdRef = useRef<number | null>(null);
    const loadedCountRef = useRef(0);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const frameIndices = getFrameIndices();
        const totalUsedFrames = frameIndices.length;
        framesRef.current = new Array(totalUsedFrames);

        const resize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        };
        resize();
        window.addEventListener('resize', resize);

        let animationStarted = false;
        const frameInterval = 1000 / FPS;
        let lastTime = 0;

        const animate = (timestamp: number) => {
            if (timestamp - lastTime >= frameInterval) {
                const frame = framesRef.current[currentFrameRef.current];
                if (frame && frame.complete) {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
                }
                currentFrameRef.current = (currentFrameRef.current + 1) % totalUsedFrames;
                lastTime = timestamp;
            }
            animationIdRef.current = requestAnimationFrame(animate);
        };

        frameIndices.forEach((frameNum, idx) => {
            const img = new Image();
            img.src = `${BASE_PATH}${formatFrame(frameNum)}${FRAME_EXT}`;
            img.onload = () => {
                framesRef.current[idx] = img;
                loadedCountRef.current++;
                if (loadedCountRef.current >= 3 && !animationStarted) {
                    animationStarted = true;
                    animationIdRef.current = requestAnimationFrame(animate);
                }
            };
        });

        return () => {
            window.removeEventListener('resize', resize);
            if (animationIdRef.current !== null) {
                cancelAnimationFrame(animationIdRef.current);
            }
        };
    }, []);

    // Irmão do <main> no Fragment — position:fixed fica fixo no viewport
    // z-index negativo garante que fique ATRÁS do main e de todo conteúdo
    return (
        <canvas
            ref={canvasRef}
            style={{
                position: 'fixed',
                inset: 0,
                width: '100vw',
                height: '100vh',
                zIndex: -1,
                filter: 'brightness(1.5) saturate(1.2)',
                pointerEvents: 'none',
            }}
            aria-hidden="true"
        />
    );
};

export default AnimatedBackground;
