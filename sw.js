/* Gestor Mercearia - Service Worker
 * A CADA ATUALIZACAO DO APP: aumente o numero da VERSAO abaixo.
 * Sem isso, os celulares continuam abrindo a versao antiga guardada no cache. */
'use strict';

const VERSAO = 'v11';
const PREFIXO = 'gestor-mercearia-';
const CACHE = PREFIXO + VERSAO;

// Sem estes o app nao abre offline: se um falhar, a instalacao falha e tenta de novo depois.
const ESSENCIAIS = ['./', './index.html', './manifest.json'];
// Se faltar um icone no repositorio, o app continua funcionando offline.
const OPCIONAIS = ['./icone-192.png', './icone-512.png', './icone-maskable-512.png', './icone-apple-180.png', './leitor.js', './qrcode.js'];

const buscarNovo = (url) => new Request(url, { cache: 'reload' });

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ESSENCIAIS.map(buscarNovo));
    await Promise.all(OPCIONAIS.map((url) => cache.add(buscarNovo(url)).catch(() => {})));
  })());
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    // Apaga somente caches antigos DESTE app: em usuario.github.io todos os
    // repositorios dividem o mesmo espaco de cache.
    const nomes = await caches.keys();
    await Promise.all(nomes
      .filter((nome) => nome.startsWith(PREFIXO) && nome !== CACHE)
      .map((nome) => caches.delete(nome)));
    await self.clients.claim();
  })());
});

// O app avisa quando o usuario toca em "Atualizar".
self.addEventListener('message', (evento) => {
  if (evento.data === 'ATUALIZAR_AGORA') self.skipWaiting();
});

self.addEventListener('fetch', (evento) => {
  const req = evento.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const chave = req.mode === 'navigate' ? './index.html' : req;

    // 1) cache primeiro
    const guardado = await cache.match(chave, { ignoreSearch: true });
    if (guardado) return guardado;

    // 2) rede como reserva, guardando para a proxima vez
    try {
      const resposta = await fetch(req);
      if (resposta.ok && resposta.type === 'basic') {
        evento.waitUntil(cache.put(chave, resposta.clone()).catch(() => {}));
      }
      return resposta;
    } catch (erro) {
      return new Response('Sem internet e este arquivo ainda não foi salvo no aparelho.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
