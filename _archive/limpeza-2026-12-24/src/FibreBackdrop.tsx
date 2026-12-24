import React, { useEffect, useRef } from 'react';
import { FibreEngine } from './engine';

/**
 * Fundo de fibras para páginas internas (login): um véu de
 * fios longos que ondulam devagar (cena 'silk' do motor).
 */
export const FibreBackdrop: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const engine = new FibreEngine(ref.current!);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now() / 1000;
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const time = performance.now() / 1000 - t0;
      const portrait = window.innerWidth <= 820 || window.innerWidth / window.innerHeight < 1;
      engine.frame({ tau: 3.2, time: reduce ? 0 : time, intro: 99, portrait, scene: 'silk' });
    };
    raf = requestAnimationFrame(loop);
    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); engine.dispose(); };
  }, []);
  return <canvas ref={ref} className="fib-canvas" aria-hidden="true" />;
};
