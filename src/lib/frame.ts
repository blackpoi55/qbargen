import type { ReaderOptions } from "zxing-wasm/reader";

/** วิธีอ่านภาพ 1 ครั้ง กล้องใช้วนไปทีละแบบ เพราะภาพเบลอ ภาพมีเงา และเส้นบาง ติดด้วยวิธีต่างกัน */
export interface Pass {
  /** ย่อหรือขยาย (ไม่เกิน 2 เท่า) ให้ด้านยาวเท่านี้ก่อนอ่าน หน่วยพิกเซล */
  size: number;
  /** ค่าที่วัดแล้วว่าอ่านติดมากสุดโดยไม่อ่านผิด รัศมีกว้างไปทำให้แท่งเพี้ยนเป็นรหัสอื่น */
  sharpen?: { amount: number; radius: number };
  options: ReaderOptions;
}

const base: ReaderOptions = { tryHarder: true, tryInvert: false, maxNumberOfSymbols: 8, textMode: "Plain" };
/** ไม่ไล่ทุกแถวของภาพ เร็วกว่ามาก */
const light: ReaderOptions = { ...base, tryHarder: false };
/** ทุกวิธีปรับภาพต่างกัน จึงอ่านผิดไม่เหมือนกัน และใช้ยืนยันกันเองได้ (ดู confirmer) */
export const PASSES: Pass[] = [
  { size: 1040, options: { ...light, binarizer: "LocalAverage", tryInvert: true } },
  { size: 1040, sharpen: { amount: 2, radius: 1 }, options: { ...light, binarizer: "GlobalHistogram" } },
  { size: 1400, sharpen: { amount: 3, radius: 2 }, options: { ...base, binarizer: "GlobalHistogram" } },
  { size: 1800, sharpen: { amount: 3, radius: 2 }, options: { ...base, binarizer: "GlobalHistogram" } },
];

/** ลำดับที่กล้องวนใช้ PASSES แบบเบามาก่อนและบ่อยกว่า ป้ายชัดจะติดในสองภาพแรก */
export const CAMERA_ORDER = [0, 1, 2, 0, 1, 3];

/** เฉลี่ยตามแนวเดียวแบบเลื่อนหน้าต่าง เวลาไม่ขึ้นกับรัศมี */
function blurLine(src: Float32Array, dst: Float32Array, start: number, step: number, n: number, radius: number) {
  const at = (i: number) => src[start + Math.min(n - 1, Math.max(0, i)) * step];
  let sum = 0;
  for (let i = -radius; i <= radius; i++) sum += at(i);
  const size = radius * 2 + 1;
  for (let i = 0; i < n; i++) {
    dst[start + i * step] = sum / size;
    sum += at(i + radius + 1) - at(i - radius);
  }
}

/** แปลงเป็นขาวดำแล้วเร่งขอบให้คม ช่วยให้แท่งบางที่กล้องถ่ายเบลอแยกจากกัน แก้ภาพเดิมตรง ๆ */
export function sharpen(img: { data: Uint8ClampedArray; width: number; height: number }, { amount, radius }: { amount: number; radius: number }): void {
  const { data, width: w, height: h } = img;
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  const rows = new Float32Array(gray.length);
  const soft = new Float32Array(gray.length);
  for (let y = 0; y < h; y++) blurLine(gray, rows, y * w, 1, w, radius);
  for (let x = 0; x < w; x++) blurLine(rows, soft, x, w, h, radius);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    data[p] = data[p + 1] = data[p + 2] = gray[i] + amount * (gray[i] - soft[i]);
  }
}

/** โค้ด 2 มิติมีระบบแก้คำผิดในตัว อ่านออกครั้งเดียวก็เชื่อได้ บาร์โค้ดแบบแท่งไม่มี */
const selfChecked = (format: string) => /QR|DataMatrix|Aztec|PDF417/.test(format);

/**
 * ภาพเบลอบางครั้งอ่านได้เป็นรหัสอื่น และผิดเหมือนเดิมทุกครั้งที่อ่านด้วยวิธีเดิม
 * จึงเชื่อเมื่อวิธีอ่านอย่างน้อย 2 แบบได้ตรงกัน และไม่มีรหัสอื่นที่ได้เสียงเท่ากัน
 */
export function confirmer(windowMs = 2500) {
  let reads: { text: string; pass: number; at: number }[] = [];
  return (text: string, format: string, pass: number, now: number): boolean => {
    if (selfChecked(format)) return true;
    reads = [...reads.filter((r) => now - r.at < windowMs), { text, pass, at: now }];
    const votes = new Map<string, Set<number>>();
    for (const r of reads) votes.set(r.text, (votes.get(r.text) ?? new Set()).add(r.pass));
    const mine = votes.get(text)!.size;
    return mine >= 2 && [...votes].every(([t, v]) => t === text || v.size < mine);
  };
}

const many: ReaderOptions = { ...base, maxNumberOfSymbols: 255 };
/** รูปถ่ายมีความละเอียดสูงและอาจมีหลายป้าย จึงเริ่มจากขนาดใหญ่ */
export const PHOTO_PASSES: Pass[] = [
  { size: 4000, options: { ...many, binarizer: "LocalAverage", tryInvert: true } },
  // กล้องตัดมาแค่กรอบเล็ง (ราวครึ่งภาพ) รูปเต็มจึงต้องใช้ขนาดเกือบ 2 เท่าให้แท่งกว้างเท่ากัน
  ...PASSES.map((p) => ({ ...p, size: Math.round(p.size * 1.85), options: { ...p.options, tryHarder: true, maxNumberOfSymbols: 255 } })),
  ...PASSES.slice(0, 2).map((p) => ({ ...p, options: { ...p.options, tryHarder: true, maxNumberOfSymbols: 255 } })),
];

export interface PhotoRead { text: string; format: string; pass: number; /** กึ่งกลางโค้ด เทียบกับขนาดรูป 0 ถึง 1 */ x: number; y: number }

/** รวมผลทุกวิธีตามตำแหน่งบนรูป แต่ละจุดต้องมี 2 วิธีที่อ่านได้ตรงกันและชนะรหัสอื่น */
export function agree(reads: PhotoRead[]): { sure: PhotoRead[]; unsure: number } {
  const spots: PhotoRead[][] = [];
  for (const r of reads) {
    const spot = spots.find(([s]) => Math.hypot(s.x - r.x, s.y - r.y) < 0.03);
    if (spot) spot.push(r);
    else spots.push([r]);
  }
  const sure: PhotoRead[] = [];
  for (const spot of spots) {
    const votes = new Map<string, Set<number>>();
    for (const r of spot) votes.set(r.text, (votes.get(r.text) ?? new Set()).add(r.pass));
    const [first, second] = [...votes].sort((a, b) => b[1].size - a[1].size);
    const checked = spot.find((r) => selfChecked(r.format));
    if (checked) sure.push(checked);
    else if (first[1].size >= 2 && first[1].size > (second?.[1].size ?? 0)) sure.push(spot.find((r) => r.text === first[0])!);
  }
  return { sure, unsure: spots.length - sure.length };
}
