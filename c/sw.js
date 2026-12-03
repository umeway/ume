// Lets the home-screen app open without a connection. Network first, so a new version shows up at once;
// the cached copy is used only when the network fails or stalls. textdb (the answers) is never cached here —
// the page keeps its own copy of the answers in localStorage.
"use strict";

const CACHE = "ume-cal-v1";
const CORE = ["./", "calendar.css", "textdb.js", "calendar.js", "../holidays.js", "apple-touch-icon.png", "icon-192.png"];
const STALL_MS = 4000;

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
  if (req.method !== "GET" || url.origin !== location.origin) return; // textdb, fonts: straight to the network
  e.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const network = fetch(req).then((res) => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  });
  const fallback = () => cache.match(req, { ignoreSearch: true }); // ?id=… and ?v=… share one copy
  try {
    const res = await Promise.race([network, new Promise((_, no) => setTimeout(no, STALL_MS))]);
    return res;
  } catch {
    return (await fallback()) || network; // nothing cached yet: keep waiting for the network after all
  }
}
