import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
// Geist é a única fonte do app; aqui ela vale em qualquer rota, inclusive no 404 e no carregamento.
import '@fontsource/geist/400.css'
import '@fontsource/geist/500.css'
import '@fontsource/geist/600.css'
import './styles/index.css'

// O antigo service worker de segurança foi aposentado: ele injetava uma CSP que bloqueava o
// login do Google e as fontes. public/security-sw.js agora só se desregistra nos clientes antigos.

// Tratamento de erro global
window.onerror = (msg, url, lineNo, columnNo, error) => {
  console.error('Erro:', {
    message: msg,
    url: url,
    lineNo: lineNo,
    columnNo: columnNo,
    error: error
  });
  return false;
};

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
} else {
  console.error('Elemento root não encontrado no DOM');
}
