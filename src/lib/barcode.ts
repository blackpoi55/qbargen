import bwipjs from "bwip-js/generic";
import { getSymbology, validate, type SymbologyId } from "./symbologies";

export type Ecc = "L" | "M" | "Q" | "H";

/** รูปทรงของโค้ดในหน่วย module ยังไม่ผูกกับขนาดจริง */
export interface CodeGeometry {
  kind: "1d" | "2d";
  /** ค่าที่เข้ารหัสจริง (รวม check digit แล้ว) */
  value: string;
  w: number;
  /** 1D จะเป็น 1 แล้วค่อยยืดตามความสูงที่ต้องการ */
  h: number;
  quiet: number;
  /** [x, y, w, h] ของส่วนสีเข้ม */
  rects: [number, number, number, number][];
  /** มีเฉพาะโค้ดที่เป็นตารางจัตุรัส ใช้วาด QR แบบจุด/มุมมน */
  matrix?: { size: number; dark: (x: number, y: number) => boolean };
}

export type EncodeResult = { ok: true; code: CodeGeometry } | { ok: false; error: string };

type Raw1D = { sbs: number[] };
type Raw2D = { pixs: number[]; pixx: number; pixy: number };
type RawFn = (o: Record<string, unknown>) => (Raw1D | Raw2D)[];

const cache = new Map<string, EncodeResult>();
const CACHE_LIMIT = 20_000;

export function encode(id: SymbologyId, text: string, ecc: Ecc = "M"): EncodeResult {
  const key = `${id}|${ecc}|${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const result = encodeUncached(id, text, ecc);
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, result);
  return result;
}

function encodeUncached(id: SymbologyId, text: string, ecc: Ecc): EncodeResult {
  const v = validate(id, text);
  if (!v.ok) return v;
  const sym = getSymbology(id);
  let raw: Raw1D | Raw2D;
  try {
    const opts: Record<string, unknown> = { bcid: sym.bcid, text: v.value };
    if (id === "qrcode" || id === "gs1qr") opts.eclevel = ecc;
    if (id === "code93") opts.includecheck = true; // มาตรฐานบังคับ ไม่มีแล้วเครื่องสแกนไม่อ่าน
    raw = (bwipjs.raw as unknown as RawFn)(opts)[0];
  } catch (e) {
    return { ok: false, error: explain(e, sym.label) };
  }

  if ("sbs" in raw) {
    const rects: CodeGeometry["rects"] = [];
    let x = 0;
    raw.sbs.forEach((n, i) => {
      if (i % 2 === 0 && n > 0) rects.push([x, 0, n, 1]);
      x += n;
    });
    // บางชนิดลงท้ายด้วยช่องว่าง ตัดออกเพื่อให้จัดกึ่งกลางได้ตรง
    const last = rects[rects.length - 1];
    return { ok: true, code: { kind: "1d", value: v.value, w: last[0] + last[2], h: 1, quiet: sym.quiet, rects } };
  }

  const { pixs, pixx, pixy } = raw;
  const rows = pixs.length / pixx;
  const rowH = pixy / rows; // PDF417 แต่ละแถวสูงหลาย module
  const rects: CodeGeometry["rects"] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < pixx; x++) {
      if (!pixs[y * pixx + x]) continue;
      const start = x;
      while (x + 1 < pixx && pixs[y * pixx + x + 1]) x++;
      rects.push([start, y * rowH, x - start + 1, rowH]);
    }
  }
  return {
    ok: true,
    code: {
      kind: "2d",
      value: v.value,
      w: pixx,
      h: pixy,
      quiet: sym.quiet,
      rects,
      matrix:
        rows === pixx
          ? { size: pixx, dark: (x, y) => x >= 0 && y >= 0 && x < pixx && y < rows && !!pixs[y * pixx + x] }
          : undefined,
    },
  };
}

function explain(e: unknown, label: string): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/too long|maxlength|no valid symbol|too much data|exceeds/i.test(msg)) return `ข้อมูลยาวเกินที่ ${label} รับได้`;
  return `สร้าง ${label} ไม่ได้: ${msg.replace(/^bwipp?\.[\w-]+#\d+:\s*/, "")}`;
}

export type Readability = "good" | "fair" | "poor";

/** ประเมินจากความกว้างแท่ง/ช่องเล็กสุด (มม.) */
export function readability(kind: "1d" | "2d", moduleMm: number): Readability {
  const m = moduleMm + 1e-6;
  if (kind === "1d") return m >= 0.25 ? "good" : m >= 0.19 ? "fair" : "poor";
  return m >= 0.35 ? "good" : m >= 0.25 ? "fair" : "poor";
}
