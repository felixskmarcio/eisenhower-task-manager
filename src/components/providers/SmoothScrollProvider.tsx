import React from 'react';
import { ReactLenis } from '@studio-freight/react-lenis';

// O GSAP que ficava aqui só registrava um plugin e um ticker sem efeito, e nenhuma tela
// ativa o usa (só componentes sem importadores): saía junto no arquivo principal (~110 kB).

interface SmoothScrollProviderProps {
    children: React.ReactNode;
}

export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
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
