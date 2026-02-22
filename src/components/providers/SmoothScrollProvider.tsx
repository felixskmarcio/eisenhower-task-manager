import React, { useEffect } from 'react';
import { ReactLenis } from '@studio-freight/react-lenis';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface SmoothScrollProviderProps {
    children: React.ReactNode;
}

export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
    useEffect(() => {
        // Sincroniza o ticker do GSAP com as atualizações do scroll para evitar抖动 (jitter)
        gsap.ticker.add((time) => {
            // O lenis lida com o seu próprio RAF, mas se houver dependências do GSAP precisando do tempo exato
            // podemos usar gsap.ticker
        });

        // Desativa a suavização de lag do GSAP para não dar conflito com a inércia do Lenis
        gsap.ticker.lagSmoothing(0);

        return () => {
            // Cleanup no unmount se necessário
        };
    }, []);

    return (
        <ReactLenis
            root
            options={{
                lerp: 0.08,             // Fator de inércia - quanto menor, mais "pesado" e suave o deslize
                smoothWheel: true,      // Habilita rolagem suave para mouse
                syncTouch: false,       // Em mobile geralmente deixamos o nativo agir
                wheelMultiplier: 1.2,   // Velocidade base da rodinha do mouse
            }}
        >
            {children}
        </ReactLenis>
    );
}
