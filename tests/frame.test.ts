import { readFileSync } from "node:fs";
import sharp from "sharp";
import { beforeAll, expect, it } from "vitest";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { encode } from "@/lib/barcode";
import { agree, confirmer, PASSES, sharpen } from "@/lib/frame";

beforeAll(() => { prepareZXingModule({ overrides: { wasmBinary: readFileSync("public/zxing_reader.wasm").buffer as ArrayBuffer } }); });

const CODE = "1004-087-0222";

/** ภาพป้ายแบบที่กล้องมือถือถ่ายได้: แท่งบางสุดกว้าง 2 พิกเซล เอียง และเบลอ */
async function photo(blur: number, angle: number) {
  const e = encode("code128", CODE);
  if (!e.ok) throw new Error(e.error);
  const k = 2 * 3; // วาดใหญ่ 3 เท่าแล้วย่อ เหมือนเลนส์จริง
  const bars = e.code.rects.map(([x, , w]) => `<rect x="${x * k}" width="${w * k}" height="450"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2100" height="1500"><rect width="100%" height="100%" fill="#e8e6e0"/><g fill="#222" transform="translate(${(2100 - e.code.w * k) / 2} 500)">${bars}</g></svg>`;
  const big = await sharp(await sharp(Buffer.from(svg)).blur(blur * 3).toBuffer()).rotate(angle, { background: "#e8e6e0" }).toBuffer();
  return sharp(big).resize({ width: 700 }).png().toBuffer();
}

it("ภาพเบลอที่อ่านวิธีเดียวไม่ติดทุกภาพ: ใช้ครบทุกวิธีแล้วได้มากกว่า และไม่ยืนยันรหัสผิดเลย", async () => {
  let plain = 0;
  let confirmed = 0;
  const wrong: string[] = [];
  for (const blur of [0.6, 0.8, 1, 1.2, 1.4]) for (const angle of [0, 2, 5]) {
    const src = await photo(blur, angle);
    const ok = confirmer();
    for (const [n, p] of PASSES.entries()) {
      const { data, info } = await sharp(src).resize({ width: Math.min(1400, p.size) }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const img = { data: new Uint8ClampedArray(data), width: info.width, height: info.height } as ImageData;
      if (p.sharpen) sharpen(img, p.sharpen);
      for (const r of (await readBarcodes(img, p.options)).filter((x) => x.isValid)) {
        if (!p.sharpen && r.text === CODE) plain++;
        if (ok(r.text, r.format, n, n)) { if (r.text === CODE) confirmed++; else wrong.push(r.text); }
      }
    }
  }
  expect(wrong).toEqual([]);
  expect(confirmed).toBeGreaterThan(plain);
}, 60_000);
it("บาร์โค้ดแท่ง: เชื่อเมื่อ 2 วิธีอ่านได้ตรงกันเท่านั้น ส่วนโค้ด 2 มิติเชื่อได้ทันที", () => {
  const c = confirmer(1000);
  const ok = (text: string, pass: number, now: number) => c(text, "Code128", pass, now);
  expect([ok("ผิด", 0, 0), ok("ผิด", 0, 100), ok("ผิด", 0, 200)]).toEqual([false, false, false]);
  expect(ok("ถูก", 1, 300)).toBe(false);
  expect(ok("ถูก", 2, 400)).toBe(true);
  expect(ok("ผิด", 1, 500)).toBe(false); // เสียงเท่ากัน ยังไม่รู้ว่าอันไหนถูก
  expect(ok("ถูก", 3, 600)).toBe(true);
  expect(ok("ถูก", 1, 5000)).toBe(false); // ของเก่าหมดอายุแล้ว
  expect(c("ก", "DataMatrix", 0, 6000)).toBe(true);
});
it("รูปถ่าย: ตัดสินแยกทีละตำแหน่ง ป้ายที่อ่านได้ไม่ตรงกันไม่ถูกส่งออกไป", () => {
  const r = (text: string, pass: number, y: number, format = "Code128") => ({ text, format, pass, x: 0.5, y });
  const out = agree([r("A", 0, 0.2), r("A", 1, 0.21), r("B", 0, 0.5), r("C", 1, 0.5), r("A", 0, 0.8), r("A", 2, 0.8), r("Q", 0, 0.95, "QRCode")]);
  expect(out.sure.map((x) => [x.text, x.y])).toEqual([["A", 0.2], ["A", 0.8], ["Q", 0.95]]);
  expect(out.unsure).toBe(1);
  expect(agree([])).toEqual({ sure: [], unsure: 0 });
});
