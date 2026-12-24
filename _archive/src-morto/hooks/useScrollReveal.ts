import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Register ScrollTrigger if not already registered
if (typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
}

export function useScrollReveal(options = { y: 60, duration: 1.4, opacity: 0, ease: 'power3.out' }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = ref.current;
        if (!element) return;

        // Initial state
        gsap.set(element, {
            y: options.y,
            opacity: options.opacity
        });

        const trigger = ScrollTrigger.create({
            trigger: element,
            start: "top 85%",
            // toggleActions: "play none none reverse", // Se quiser que anime na volta
            onEnter: () => {
                gsap.to(element, {
                    y: 0,
                    opacity: 1,
                    duration: options.duration,
                    ease: options.ease,
                    overwrite: 'auto'
                });
            },
            // Descomentar caso queira a animação revertida ao subir
            // onLeaveBack: () => {
            //   gsap.to(element, {
            //     y: options.y,
            //     opacity: options.opacity,
            //     duration: options.duration,
            //     ease: options.ease,
            //     overwrite: 'auto'
            //   });
            // }
        });

        return () => {
            trigger.kill();
        };
    }, [options.y, options.duration, options.opacity, options.ease]);

    return ref;
}
