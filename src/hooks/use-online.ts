import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
};

/** Estado de conexão do navegador (não garante que o servidor responda). */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
