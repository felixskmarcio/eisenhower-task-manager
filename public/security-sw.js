/**
 * Kill switch do antigo service worker de "segurança".
 *
 * Versões anteriores do app registravam este arquivo, que injetava uma CSP restritiva
 * (script-src 'self') em todas as respostas — bloqueando o script do Google Identity e as
 * fontes — e servia index.html/chunks velhos do cache. Navegadores que ainda o têm
 * instalado baixam esta versão, que apaga os caches, se desregistra e recarrega as abas.
 * O app não registra mais nenhum service worker; este arquivo pode ser removido quando
 * não houver mais clientes antigos.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((client) => client.navigate(client.url));
    })(),
  );
});
