/* ============================================================
   sw.js — قشرة المنصة للعمل من غير نت
   القاعدة: مفيش صفحة ولا ستايل قديم بعد أي نشر.
   كل الطلبات بتروح للنت الأول، والكاش بديل بس لما النت يقطع.
   ============================================================ */
const VERSION = "20261227i";
const CACHE = "sawy-shell-" + VERSION;

/* القشرة: كل صفحة، كل ستايل، كل سكربت، أيقونات التثبيت، وموديلات مختبر الأحياء.
   لو ملف منهم مش موجود، التثبيت بيكمل والباقي بيتخزن. */
const SHELL = [
  "./",
  "./index.html",
  "./login.html",
  "./register.html",
  "./student.html",
  "./teacher.html",
  "./secretary.html",
  "./parent.html",
  "./app.html",
  "./offline.html",
  "./style.css",
  "./landing.css",
  "./olive.css",
  "./student-dash.css",
  "./student-dash.js",
  "./app.js",
  "./credits.html",
  "./stills.js",
  "./assets/stills/hero-poster-720.webp",
  "./assets/stills/lab-band-800.webp",
  "./assets/site-auth.js",
  "./manifest.webmanifest",
  "./assets/logo-192.png",
  "./assets/logo-512.png",
  "./assets/logo-180.png",
  "./assets/logo-maskable-512.png",
  "./assets/logo-tile.svg",
  "./assets/favicon-48.png",
  "./bio/bio.css",
  "./bio/bio3d.js",
  "./bio/bio-real.js",
  "./bio/bio-models.js",
  "./bio/bio-models2.js",
  "./bio/bio-models3.js",
  "./bio/three.module.min.js",
  "./bio/GLTFLoader.js",
  "./bio/BufferGeometryUtils.js",
  "./bio/body.glb",
  "./bio/heart.glb",
  "./bio/body-regions.json",
  "./bio/heart-parts.json",
  "./bio/svg-cell.svg",
  "./bio/svg-dna.svg",
  "./bio/svg-heart.svg"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: "reload" }))));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

function isFresh(url) {
  return /\.(?:html|css|js|webmanifest)$/i.test(url.pathname) || url.pathname.endsWith("/");
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // سوبابيز والخطوط بره الكاش
  if (url.pathname.includes("/rest/") || url.pathname.includes("/auth/")) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(req, { cache: isFresh(url) ? "no-store" : "default" });
      if (fresh && fresh.ok) { cache.put(req, fresh.clone()).catch(() => {}); }
      return fresh;
    } catch (err) {
      /* أي إصدار في الرابط (؟v=) ميفرقش وقت الانقطاع: بنطابق بنفس المسار */
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") {
        const offline = await cache.match("./offline.html", { ignoreSearch: true });
        if (offline) return offline;
        const shell = (await cache.match("./index.html", { ignoreSearch: true })) || (await cache.match("./", { ignoreSearch: true }));
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
