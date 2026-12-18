import React, { useEffect, useState } from 'react';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@/styles/fibres.css';
import { motion, AnimatePresence } from 'framer-motion';

interface LoadingScreenProps {
  onLoadingComplete?: () => void;
  minLoadingTime?: number; // tempo mínimo para exibir a tela de carregamento em ms
}

const LoadingScreen: React.FC<LoadingScreenProps> = ({ 
  onLoadingComplete,
  minLoadingTime = 1800 // padrão de 1.8 segundos
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [tip, setTip] = useState('');
  
  // Array de dicas motivacionais ou informativas sobre a Matriz de Eisenhower
  const tips = [
    "Dica: Foque primeiro nas tarefas importantes e urgentes.",
    "Dica: Agende um tempo específico para tarefas importantes não urgentes.",
    "Dica: Tarefas não importantes mas urgentes podem ser delegadas.",
    "Dica: Elimine tarefas que não são importantes nem urgentes.",
    "Dica: Revise sua matriz pelo menos uma vez ao dia.",
    "Dica: Use tags para agrupar tarefas semelhantes.",
    "Dica: Reserve blocos de tempo para tarefas urgentes.",
    "Dica: Controle seu tempo com a Matriz de Eisenhower."
  ];

  // Selecionar uma dica aleatória ao carregar
  useEffect(() => {
    const randomTip = tips[Math.floor(Math.random() * tips.length)];
    setTip(randomTip);
  }, []);

  useEffect(() => {
    const startTime = Date.now();
    
    // Simula um tempo mínimo de carregamento para que o usuário possa ver a animação
    const timer = setTimeout(() => {
      const elapsedTime = Date.now() - startTime;
      
      // Se ainda não passou o tempo mínimo, aguardamos um pouco mais
      if (elapsedTime < minLoadingTime) {
        const remainingTime = minLoadingTime - elapsedTime;
        setTimeout(() => {
          setIsVisible(false);
          if (onLoadingComplete) onLoadingComplete();
        }, remainingTime);
      } else {
        // Se já passou o tempo mínimo, podemos esconder o loader
        setIsVisible(false);
        if (onLoadingComplete) onLoadingComplete();
      }
    }, 600); // Damos um pequeno tempo para que o componente seja montado e renderizado

    return () => clearTimeout(timer);
  }, [onLoadingComplete, minLoadingTime]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="fib-root fib-loading"
          role="status"
          aria-live="polite"
          aria-label="Carregando"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="fib-load-mark">
            <svg viewBox="0 0 26 22" aria-hidden="true">
              <defs>
                <linearGradient id="fibLogoL" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f4d898" />
                  <stop offset="1" stopColor="#c8913f" />
                </linearGradient>
              </defs>
              <path className="b1" d="M2 21 L8 1 H12 L6 21Z" fill="url(#fibLogoL)" />
              <path className="b2" d="M9 21 L15 1 H19 L13 21Z" fill="url(#fibLogoL)" />
              <path className="b3" d="M16 21 L22 1 H26 L20 21Z" fill="url(#fibLogoL)" />
            </svg>
          </div>
          <div className="fib-load-name">Task Eagle Eye</div>
          <div className="fib-load-bar">
            <motion.i
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: minLoadingTime / 1000, ease: 'easeInOut' }}
            />
          </div>
          <p className="fib-load-tip">{tip}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default LoadingScreen;
