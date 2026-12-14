import { readFileSync } from "node:fs";
import vm from "node:vm";
import { expect, it } from "vitest";

const ORIGIN = "https://example.test";
const FILE = /\.(wasm|xlsx|webmanifest|png|ttf)$/;

/** รันขั้นติดตั้งของ sw.js กับเว็บจำลอง คืนรายชื่อไฟล์ที่เก็บได้ */
async function install(site: Record<string, [type: string, body: string]>): Promise<string[]> {
  const stored = new Set<string>();
  const on: Record<string, (e: { waitUntil(p: Promise<unknown>): void }) => void> = {};
  const self = {
    location: new URL(`${ORIGIN}/sw.js?v=1`),
    addEventListener: (type: string, f: (typeof on)[string]) => { on[type] = f; },
  };
  const fetch = async (path: string) => {
    const hit = site[path] ?? (FILE.test(path) && !path.startsWith("/_next/") ? ["application/octet-stream", ""] : null);
    return hit ? new Response(hit[1], { headers: { "content-type": hit[0] } }) : new Response("", { status: 404 });
  };
  const caches = { open: async () => ({ put: async (path: string) => void stored.add(path) }) };
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), { self, fetch, caches, URL, setTimeout, Response });
  let done: Promise<unknown> = Promise.resolve();
  on.install({ waitUntil: (p) => { done = p; } });
  await done;
  return [...stored];
}

const site = (dir: string, withCss = true) => {
  const html: [string, string] = ["text/html", `<link href="/_next/${dir}/chunks/a.css"><script src="/_next/${dir}/chunks/b-_~1.js"></script>`];
  return {
    ...Object.fromEntries(["/", "/batch", "/print", "/scan", "/install"].map((p) => [p, html])),
    ...(withCss && { [`/_next/${dir}/chunks/a.css`]: ["text/css", "src:url(../media/font-s.p.1.ttf)"] as [string, string] }),
    [`/_next/${dir}/chunks/b-_~1.js`]: ["application/javascript", `["${dir}/chunks/lazy.js"]; "static/not-real.js"`] as [string, string],
    [`/_next/${dir}/chunks/lazy.js`]: ["application/javascript", ""] as [string, string],
    [`/_next/${dir}/media/font-s.p.1.ttf`]: ["font/ttf", ""] as [string, string],
  };
};

it.each(["static", "static/immutable"])("เก็บไฟล์ครบเมื่อ build วางไว้ที่ %s", async (dir) => {
  const files = await install(site(dir));
  for (const f of ["chunks/a.css", "chunks/b-_~1.js", "chunks/lazy.js", "media/font-s.p.1.ttf"]) expect(files).toContain(`/_next/${dir}/${f}`);
  expect(files).toEqual(expect.arrayContaining(["/", "/install", "/zxing_reader.wasm", "/qbargen-template.xlsx"]));
});
it("ไฟล์ขาดต้องติดตั้งไม่ผ่าน ไม่ใช่ข้ามไปเงียบ ๆ", async () => {
  await expect(install(site("static/immutable", false))).rejects.toThrow("404");
  await expect(install(Object.fromEntries(["/", "/batch", "/print", "/scan", "/install"].map((p) => [p, ["text/html", "<p>"]])))).rejects.toThrow();
});
