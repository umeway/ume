// Lets the home-screen app open fast and without a connection. textdb (the answers) is never cached here —
// the page keeps its own copy of the answers in localStorage.
//   files with ?v=… (CSS/JS)  cache first: a version never changes, so the cached copy is always right
//   the page itself           network first, but give up after 1.5 s and use the cached copy
"use strict";

const CACHE = "ume-cal-v3";
const CORE = ["./", "icon-32.png", "icon-192.png", "apple-touch-icon.png"];
const STALL_MS = 1500;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // textdb: straight to the network
  if (req.mode === "navigate") e.respondWith(page(req));
  else if (url.searchParams.has("v")) e.respondWith(versioned(req));
  else e.respondWith(page(req));
});

async function versioned(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req); // exact URL incl. ?v=
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function page(req) {
  const cache = await caches.open(CACHE);
  const network = fetch(req).then((res) => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  });
  try {
    return await Promise.race([network, new Promise((_, no) => setTimeout(no, STALL_MS))]);
  } catch {
    // ?id=… pages share one cached copy of the page
    return (await cache.match(req, { ignoreSearch: req.mode === "navigate" })) || network;
  }
}
