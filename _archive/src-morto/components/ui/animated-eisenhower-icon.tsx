import React from 'react';

export const AnimatedEisenhowerIcon = ({ className = "w-5 h-5", strokeWidth = 2 }: { className?: string, strokeWidth?: number }) => {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
        >
            <style>
                {`
          @keyframes icon-spin {
            100% { transform: rotate(360deg); }
          }
          @keyframes icon-spin-reverse {
            100% { transform: rotate(-360deg); }
          }
          .spin-layer {
            animation: icon-spin 4s linear infinite;
            transform-origin: center;
          }
          .spin-layer-slow {
            animation: icon-spin 8s linear infinite;
            transform-origin: center;
          }
          .reverse-spin-layer {
            animation: icon-spin-reverse 6s linear infinite;
            transform-origin: center;
          }
          .pulse-dot {
            animation: pulse-dot-anim 2s infinite alternate;
          }
          @keyframes pulse-dot-anim {
            0% { transform: scale(0.6); }
            100% { transform: scale(1.4); }
          }
        `}
            </style>

            {/* Outer subtle ring */}
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" strokeWidth={strokeWidth * 0.5} />

            {/* Main spinning progress ring */}
            <circle
                cx="12" cy="12" r="7.5"
                stroke="currentColor"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray="32"
                strokeDashoffset="12"
                className="spin-layer"
            />

            {/* Orbiting dots simulating particles */}
            <g className="spin-layer-slow translate-x-12 translate-y-12" style={{ transformOrigin: '12px 12px' }}>
                <circle cx="12" cy="3" r="1.5" fill="currentColor" className="pulse-dot" style={{ animationDelay: '0s', transformOrigin: '12px 3px' }} />
                <circle cx="4.2" cy="16.5" r="1.5" fill="currentColor" className="pulse-dot" style={{ animationDelay: '0.6s', transformOrigin: '4.2px 16.5px' }} />
                <circle cx="19.8" cy="16.5" r="1.5" fill="currentColor" className="pulse-dot" style={{ animationDelay: '1.2s', transformOrigin: '19.8px 16.5px' }} />
            </g>

            {/* Inner dashed core */}
            <g className="reverse-spin-layer" opacity="0.8">
                <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1" strokeDasharray="3 2" />
            </g>
        </svg>
    );
};
