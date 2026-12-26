import React from 'react';
import { useScrollReveal } from '../../hooks/useScrollReveal';

interface RevealWrapperProps extends React.HTMLAttributes<HTMLDivElement> {
    children: React.ReactNode;
    y?: number;
    duration?: number;
}

export function RevealWrapper({ children, y = 60, duration = 1.4, className, ...props }: RevealWrapperProps) {
    const ref = useScrollReveal({ y, duration, opacity: 0, ease: 'power3.out' });

    return (
        <div ref={ref} className={className} {...props}>
            {children}
        </div>
    );
}
