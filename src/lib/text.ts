import type { LoadedFont } from "./fonts";

export const PT = 25.4 / 72; // 1pt เป็น มม.

export interface ShapedText {
  text: string;
  width: number;
  glyphs: { id: number; x: number; y: number }[];
}

type Run = { advance: number; glyphs: { id: number; x: number; y: number }[] };
const runs = new Map<string, Run>();

/** ผลจัดตัวอักษรในหน่วยของฟอนต์ ไม่ขึ้นกับขนาด จึงจำไว้ใช้ซ้ำได้ทุกขนาด */
function runOf(font: LoadedFont, text: string): Run {
  const key = `${font.key}|${text}`;
  let r = runs.get(key);
  if (!r) {
    const { glyphs, positions } = font.fk.layout(text);
    let pen = 0;
    r = {
      glyphs: glyphs.map((g, i) => {
        const p = positions[i];
        const out = { id: g.id, x: pen + p.xOffset, y: p.yOffset };
        pen += p.xAdvance;
        return out;
      }),
      advance: 0,
    };
    r.advance = pen;
    if (runs.size > 20_000) runs.clear();
    runs.set(key, r);
  }
  return r;
}

const scaleOf = (font: LoadedFont, sizePt: number) => (sizePt * PT) / font.fk.unitsPerEm;
const widthOf = (font: LoadedFont, text: string, sizePt: number) => (text ? runOf(font, text).advance * scaleOf(font, sizePt) : 0);

/** จัดตำแหน่งตัวอักษร (รวมสระและวรรณยุกต์ไทย) หน่วย มม. แกน y ชี้ขึ้นจากเส้นฐาน */
export function shape(font: LoadedFont, text: string, sizePt: number): ShapedText {
  const k = scaleOf(font, sizePt);
  const r = runOf(font, text);
  return { text, width: r.advance * k, glyphs: r.glyphs.map((g) => ({ id: g.id, x: g.x * k, y: g.y * k })) };
}

export const hasMissingGlyph = (t: ShapedText) => t.glyphs.some((g) => g.id === 0);

let segmenter: Intl.Segmenter | undefined;
const breaks = new Map<string, string[]>();

/** แบ่งคำสำหรับขึ้นบรรทัดใหม่ โดยไม่แยกตัวเลขกับหน่วย (500 มก.) และไม่ทิ้งวงเล็บไว้ท้ายบรรทัด */
export function breakable(text: string): string[] {
  const hit = breaks.get(text);
  if (hit) return hit;
  segmenter ??= new Intl.Segmenter("th", { granularity: "word" });
  const raw = Array.from(segmenter.segment(text), (s) => s.segment);
  const out: string[] = [];
  for (const w of raw) {
    const prev = out[out.length - 1];
    const glue =
      prev !== undefined &&
      (/[([{/\-]$/.test(prev) || // ต่อจากวงเล็บเปิดหรือขีด
        /^[)\]}.,:;%/\-]/.test(w) || // เครื่องหมายปิดท้ายคำ
        /(ไม่|ห้าม|อย่า)\s?$/.test(prev) || // "ไม่" กับ "เกิน" คนละบรรทัดทำให้อ่านวิธีใช้ยาผิด
        /\d$/.test(prev) || // ตัวเลขติดกับตัวถัดไป
        (/\d\s$/.test(prev) && /^\p{L}/u.test(w))); // "500 " + "มก"
    if (glue) out[out.length - 1] = prev + w;
    else out.push(w);
  }
  if (breaks.size > 5000) breaks.clear();
  breaks.set(text, out);
  return out;
}

function wrap(font: LoadedFont, text: string, sizePt: number, maxW: number): string[] | null {
  if (widthOf(font, text, sizePt) <= maxW) return [text];
  const lines: string[] = [];
  let line = "";
  let width = 0;
  for (const w of breakable(text)) {
    const bare = w.trimEnd();
    if (width + widthOf(font, bare, sizePt) <= maxW) {
      line += w;
      width += widthOf(font, w, sizePt);
      continue;
    }
    if (line.trim()) lines.push(line.trim());
    line = w.trimStart();
    width = widthOf(font, line, sizePt);
    if (widthOf(font, line.trimEnd(), sizePt) > maxW) return null; // คำเดียวยังยาวเกินบรรทัด
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

export interface FittedText {
  lines: ShapedText[];
  sizePt: number;
  /** true เมื่อย่อจนสุดแล้วยังใส่ไม่ครบ ข้อความถูกตัด */
  clipped: boolean;
}

/** ขึ้นบรรทัดใหม่หรือย่อตัวอักษรให้พอดี ถ้ายังไม่พอจริง ๆ จึงตัดและแจ้งกลับ */
export function fitText(font: LoadedFont, text: string, sizePt: number, maxW: number, maxLines: number): FittedText {
  const clean = text.replace(/\s+/g, " ").trim();
  const min = Math.min(sizePt, Math.max(5, sizePt * 0.65));
  for (let s = sizePt; ; s = Math.max(min, s - 0.5)) {
    const lines = wrap(font, clean, s, maxW);
    if (lines && lines.length <= maxLines) {
      return { lines: lines.map((l) => shape(font, l, s)), sizePt: s, clipped: false };
    }
    if (s <= min) break;
  }
  const chars = Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(clean), (g) => g.segment);
  const lines: ShapedText[] = [];
  let i = 0;
  while (i < chars.length && lines.length < maxLines) {
    let line = "";
    let width = 0;
    while (i < chars.length && (width += widthOf(font, chars[i], min)) <= maxW) line += chars[i++];
    if (!line) break;
    if (lines.length === maxLines - 1 && i < chars.length) {
      while (line && widthOf(font, line + "…", min) > maxW) line = line.slice(0, -1);
      line += "…";
    }
    lines.push(shape(font, line, min));
  }
  return { lines, sizePt: min, clipped: i < chars.length };
}

/** บรรทัดเดียว ห้ามตัด (ใช้กับรหัสสินค้า) ย่อจนกว่าจะพอดี */
export function fitLine(font: LoadedFont, text: string, sizePt: number, maxW: number): { line: ShapedText; sizePt: number } {
  const line = shape(font, text, sizePt);
  if (line.width <= maxW || maxW <= 0) return { line, sizePt };
  const s = (sizePt * maxW) / line.width;
  return { line: shape(font, text, s), sizePt: s };
}
