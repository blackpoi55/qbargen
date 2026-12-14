// Service worker: เก็บทั้งเว็บไว้ในเครื่องเพื่อเปิดใช้ตอนไม่มีเน็ต
// หน้าเว็บลงทะเบียนเป็น /sw.js?v=<รุ่น> รุ่นใหม่จึงได้ที่เก็บใหม่ครบชุด แล้วค่อยลบของเก่า
const VERSION = new URL(self.location.href).searchParams.get("v") || "0";
const PREFIX = "qbargen-";
const CACHE = PREFIX + VERSION;
const PAGES = ["/", "/batch", "/print", "/scan", "/install"];
const FILES = [
  "/zxing_reader.wasm",
  "/qbargen-template.xlsx",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  ...["Sarabun", "IBMPlexSansThai", "Kanit"].flatMap((f) => [`/fonts/${f}_400Regular.ttf`, `/fonts/${f}_700Bold.ttf`]),
];
const MATCH = { ignoreSearch: true, ignoreVary: true };

/**
 * หาไฟล์ที่ไฟล์นี้ต้องใช้ต่อ รวมส่วนที่โหลดทีหลัง เช่นตัวอ่าน Excel
 * โฟลเดอร์ต่างกันตามที่ build: ในเครื่องเป็น static/chunks บน Vercel เป็น static/immutable/chunks
 */
function assetsIn(text, path) {
  const found = [...text.matchAll(/static\/[\w.~/-]+\.(?:js|css|ttf|woff2?)/g)].map((m) => `/_next/${m[0]}`);
  if (path.endsWith(".css")) {
    for (const m of text.matchAll(/url\(["']?(\.[^"')]+)/g)) found.push(new URL(m[1], self.location.origin + path).pathname);
  }
  return found;
}

async function precache() {
  const cache = await caches.open(CACHE);
  const seen = new Set();
  let scripts = 0;
  const visit = async (path, required) => {
    if (seen.has(path)) return;
    seen.add(path);
    const res = await fetch(path, { cache: path.startsWith("/_next/") ? "default" : "reload" });
    if (!res.ok || res.redirected) {
      if (required) throw new Error(`${path}: ${res.status}`);
      return; // ชื่อใน JS ที่ดูเหมือนไฟล์แต่ไม่มีจริง
    }
    if (path.endsWith(".js")) scripts++;
    const type = res.headers.get("content-type") || "";
    const text = /html|javascript|css/.test(type) ? await res.clone().text() : "";
    await cache.put(path, res);
    await Promise.all(assetsIn(text, path).map((p) => visit(p, !path.endsWith(".js"))));
  };
  await Promise.all([...PAGES, ...FILES].map((p) => visit(p, true)));
  // เก็บได้แต่หน้าเปล่าถือว่าไม่สำเร็จ จะได้ไม่บอกผู้ใช้ว่าพร้อมใช้แบบไม่มีเน็ต
  if (!scripts) throw new Error("ไม่พบไฟล์โปรแกรมในหน้าเว็บ");
}

self.addEventListener("install", (e) => e.waitUntil(precache()));

self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

/** เปิดหน้า: ใช้ของใหม่จากเน็ตก่อน ถ้าเน็ตหลุดหรือช้าเกิน 4 วินาทีใช้ของในเครื่อง */
async function page(request, url) {
  const cache = await caches.open(CACHE);
  const network = fetch(request);
  const saved = await cache.match(url.pathname, MATCH);
  if (!saved) return network.catch(async () => (await cache.match("/", MATCH)) || Response.error());
  network.catch(() => {});
  const late = new Promise((r) => setTimeout(r, 4000, saved));
  return Promise.race([network.then((res) => (res.status >= 500 ? saved : res)), late]).catch(() => saved);
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(page(e.request, url));
  } else if (url.pathname.startsWith("/_next/static/") || FILES.includes(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(url.pathname, MATCH)) || fetch(e.request)));
  }
});
