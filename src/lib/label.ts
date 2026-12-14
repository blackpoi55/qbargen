import { encode, readability, type CodeGeometry, type Ecc } from "./barcode";
import { getFont, type FontId } from "./fonts";
import type { Op } from "./scene";
import { getSymbology, type SymbologyId } from "./symbologies";
import { fitLine, fitText, hasMissingGlyph, PT, shape, type ShapedText } from "./text";

/** ข้อมูล 1 รายการ (ยา 1 ตัว) */
export interface Item {
  id: string;
  code: string;
  name: string;
  /** ความแรง ขนาดบรรจุ หรือวิธีใช้ */
  detail: string;
  lot: string;
  exp: string;
  qty: number;
}

export interface LabelDesign {
  symbology: SymbologyId;
  ecc: Ecc;
  /** stack = โค้ดอยู่ล่าง, side = โค้ดอยู่ซ้าย ข้อความอยู่ขวา */
  layout: "stack" | "side";
  align: "left" | "center";
  font: FontId;
  brand: string;
  showName: boolean;
  showDetail: boolean;
  showCodeLine: boolean;
  codePrefix: string;
  showLotExp: boolean;
  showHuman: boolean;
  showCounter: boolean;
  brandPt: number;
  namePt: number;
  textPt: number;
  humanPt: number;
  /** ความสูงแท่งของบาร์โค้ด 1D (มม.) */
  barHeight: number;
  /** ความกว้างแท่งเล็กสุดที่ต้องการ (มม.) จะย่อลงเองถ้าป้ายแคบ */
  maxModule: number;
  /** ขนาดด้านของโค้ด 2D (มม.) */
  codeSize: number;
  /** ลดความหนาแท่งดำลงเท่านี้ (มม.) ชดเชยหมึกซึม */
  inkSpread: number;
  padding: number;
  border: "none" | "dashed" | "solid";
  ink: string;
}

export interface LabelWarning {
  level: "error" | "warn";
  text: string;
}

export interface LabelResult {
  ops: Op[];
  warnings: LabelWarning[];
  /** ความกว้างแท่งที่ได้จริง (มม.) เป็น 0 ถ้าสร้างโค้ดไม่ได้ */
  moduleMm: number;
  value: string;
}

const LINE = 1.32;
const GAP = 1;
/** เล็กกว่านี้อ่านด้วยตาไม่สะดวก จะไม่ย่อลงไปอีก */
const MIN_PT = 5;

/** ปัดลงให้เต็มจุดของหัวพิมพ์ ป้องกันแท่งหนาบางไม่เท่ากัน */
export function snapToDots(moduleMm: number, dpi: number): number {
  if (!dpi) return moduleMm;
  const dot = 25.4 / dpi;
  const dots = Math.floor(moduleMm / dot + 1e-6);
  return dots >= 1 ? dots * dot : moduleMm;
}

/** จัดป้าย 1 ดวง ถ้าเนื้อหาล้นจะค่อย ๆ ย่อตัวอักษรทั้งป้ายลงจนพอดี */
export function layoutLabel(
  item: Item,
  counter: { n: number; total: number },
  d: LabelDesign,
  W: number,
  H: number,
  dpi = 0,
): LabelResult {
  let best: LabelResult | undefined;
  for (const k of [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64]) {
    const pt = (v: number) => Math.max(Math.min(v, MIN_PT), v * k);
    const scaled = k === 1 ? d : { ...d, brandPt: pt(d.brandPt), namePt: pt(d.namePt), textPt: pt(d.textPt), humanPt: pt(d.humanPt) };
    const r = layoutOnce(item, counter, scaled, W, H, dpi);
    if (!r.overflow) return r;
    best = r;
  }
  return best!;
}

function layoutOnce(
  item: Item,
  counter: { n: number; total: number },
  d: LabelDesign,
  W: number,
  H: number,
  dpi: number,
): LabelResult & { overflow: boolean } {
  let overflow = false;
  const ops: Op[] = [];
  const warnings: LabelWarning[] = [];
  const pad = Math.min(d.padding, W / 4, H / 4);
  const innerW = W - pad * 2;
  const innerH = H - pad * 2;
  const bold = getFont(d.font, true);
  const regular = getFont(d.font, false);
  const ink = d.ink;

  if (d.border !== "none") {
    ops.push({ t: "border", x: 0, y: 0, w: W, h: H, stroke: "#808080", width: 0.3, dash: d.border === "dashed" ? [1.06, 0.7] : undefined });
  }

  const sym = getSymbology(d.symbology);
  const enc = encode(d.symbology, item.code, d.ecc);
  if (!enc.ok) warnings.push({ level: "error", text: enc.error });
  const code = enc.ok ? enc.code : null;
  const value = code?.value ?? item.code;

  const side = d.layout === "side";
  let x0 = pad;
  let textW = innerW;
  let mod = 0;

  // ---- แบบโค้ดอยู่ซ้าย: จองพื้นที่โค้ดก่อน ข้อความใช้ที่เหลือ ----
  if (side) {
    const humanH = d.showHuman ? d.humanPt * PT * LINE : 0;
    const boxW = sym.kind === "2d" ? Math.min(d.codeSize, innerW * 0.5) : innerW * 0.55;
    if (code) {
      const maxH = innerH - humanH;
      mod =
        code.kind === "2d"
          ? Math.min(boxW / code.w, maxH / code.h, H / (code.h + code.quiet * 2))
          : Math.min(d.maxModule, boxW / code.w);
      mod = snapToDots(mod, dpi);
      const cw = code.w * mod;
      const ch = code.kind === "2d" ? code.h * mod : Math.min(d.barHeight, maxH);
      const top = pad + Math.max(0, (innerH - ch - humanH) / 2);
      // ให้มีที่ว่างด้านซ้ายครบตาม quiet zone
      const left = Math.max(pad, code.quiet * mod);
      ops.push(codeOp(code, left, top, mod, ch, ink, d.inkSpread));
      if (d.showHuman) {
        const t = fitLine(bold, value, d.humanPt, Math.max(cw, boxW));
        text(t.line, left + (cw - t.line.width) / 2, top + ch + humanH * 0.8, t.sizePt, true);
        checkSmall(t.sizePt);
      }
      const gap = Math.max(1.5, code.quiet * mod);
      x0 = left + cw + gap;
      textW = W - pad - x0;
    } else {
      x0 = pad + boxW + 2;
      textW = W - pad - x0;
    }
  }

  // ---- ข้อความ ----
  let y = pad;
  const textBottom = side ? H - pad : H;
  function block(str: string, pt: number, isBold: boolean, maxLines: number, what: string) {
    if (!str.trim() || textW <= 0) return;
    const f = fitText(isBold ? bold : regular, str, pt, textW, maxLines);
    if (f.clipped) overflow = true;
    if (f.clipped) warnings.push({ level: "error", text: `${what}ยาวเกินป้าย ข้อความถูกตัด ให้ใช้ป้ายใหญ่ขึ้นหรือลดขนาดตัวอักษร` });
    if (f.lines.some(hasMissingGlyph)) warnings.push({ level: "warn", text: `${what}มีอักขระที่ฟอนต์นี้ไม่มี` });
    for (const line of f.lines) {
      const lh = f.sizePt * PT * LINE;
      text(line, d.align === "center" ? x0 + (textW - line.width) / 2 : x0, y + lh * 0.78, f.sizePt, isBold);
      y += lh;
    }
  }

  // แบบ side จัดข้อความกึ่งกลางแนวตั้งหลังรู้ความสูงรวม
  const textStart = ops.length;
  block(d.brand, d.brandPt, true, 1, "หัวป้าย");
  if (d.showName) block(item.name, d.namePt, true, 2, "ชื่อ");
  if (d.showDetail) block(item.detail, d.textPt, false, 2, "รายละเอียด");
  if (d.showCodeLine) block(`${d.codePrefix}${value}`, d.textPt, false, 1, "บรรทัดรหัส");
  if (d.showLotExp) {
    const parts = [item.lot.trim() && `Lot: ${item.lot.trim()}`, item.exp.trim() && `EXP: ${item.exp.trim()}`].filter(Boolean);
    if (parts.length) block(parts.join("   "), d.textPt, true, 2, "Lot/วันหมดอายุ");
  }
  if (y > textBottom + 0.2) {
    overflow = true;
    warnings.push({ level: "error", text: "ข้อความสูงเกินป้าย ให้ปิดบางบรรทัดหรือใช้ป้ายใหญ่ขึ้น" });
  }

  const counterLine = d.showCounter ? shape(regular, `${counter.n}/${counter.total}`, Math.min(7, d.textPt)) : null;
  const counterPt = Math.min(7, d.textPt);

  if (side) {
    const free = textBottom - y;
    if (free > 0) {
      for (let i = textStart; i < ops.length; i++) {
        const o = ops[i];
        if (o.t === "text") o.y += free / 2;
      }
    }
    if (counterLine) text(counterLine, W - pad - counterLine.width, H - Math.min(pad, 1.2), counterPt, false);
  } else {
    // ---- แบบโค้ดอยู่ล่าง ----
    const humanH = d.showHuman || counterLine ? Math.max(d.showHuman ? d.humanPt : 0, counterLine ? counterPt : 0) * PT * LINE : 0;
    const bottom = H - pad;
    const areaTop = y + GAP;
    const areaH = bottom - humanH - areaTop;
    if (code) {
      mod =
        code.kind === "2d"
          ? Math.min(d.codeSize / Math.max(code.w, code.h), areaH / (code.h + code.quiet), innerW / code.w, W / (code.w + code.quiet * 2))
          : Math.min(d.maxModule, innerW / code.w, W / (code.w + code.quiet * 2));
      const minH = code.kind === "2d" ? 6 : 5;
      if (areaH < minH || mod <= 0) {
        overflow = true;
        warnings.push({ level: "error", text: "ที่ว่างไม่พอสำหรับโค้ด ให้ปิดบางบรรทัดหรือใช้ป้ายใหญ่ขึ้น" });
        mod = 0;
      } else {
        mod = snapToDots(mod, dpi);
        const cw = code.w * mod;
        const ch = code.kind === "2d" ? code.h * mod : Math.min(d.barHeight, areaH);
        ops.push(codeOp(code, (W - cw) / 2, bottom - humanH - ch, mod, ch, ink, d.inkSpread));
      }
    }
    if (d.showHuman) {
      const reserve = counterLine ? (counterLine.width + 1.5) * 2 : 0;
      const t = fitLine(bold, value, d.humanPt, innerW - reserve);
      text(t.line, (W - t.line.width) / 2, bottom - humanH * 0.2, t.sizePt, true);
      checkSmall(t.sizePt);
    }
    if (counterLine) text(counterLine, W - pad - counterLine.width, bottom - humanH * 0.2, counterPt, false);
  }

  if (code && mod > 0) {
    const r = readability(code.kind, mod);
    const mm = mod.toFixed(2);
    if (r === "poor") warnings.push({ level: "error", text: `โค้ดเล็กเกินไป (${mm} มม.) พิมพ์แล้วเส้นจะติดกัน ให้เปลี่ยนชนิดโค้ดหรือใช้ป้ายใหญ่ขึ้น` });
    else if (r === "fair") warnings.push({ level: "warn", text: `โค้ดค่อนข้างเล็ก (${mm} มม.) ควรทดลองพิมพ์ก่อน` });
  }

  return { ops, warnings, moduleMm: mod, value, overflow };

  function text(line: ShapedText, x: number, yy: number, sizePt: number, isBold: boolean) {
    ops.push({ t: "text", x, y: yy, line, sizePt, font: d.font, bold: isBold, fill: ink });
  }
  function checkSmall(pt: number) {
    if (pt < 4.5) warnings.push({ level: "warn", text: "ตัวเลขใต้โค้ดเล็กมาก อ่านด้วยตายาก" });
  }
}

/** แปลงโค้ดเป็นคำสั่งวาด inkSpread ทำให้แท่งดำบางลงโดยตำแหน่งกึ่งกลางเท่าเดิม (เฉพาะแบบเส้น) */
export function codeOp(code: CodeGeometry, x: number, y: number, mod: number, barH: number, fill: string, inkSpread = 0): Op {
  const ky = code.kind === "2d" ? mod : barH;
  // ไม่ให้แท่งเล็กสุดหายไปเกินครึ่ง
  const cut = code.kind === "1d" ? Math.min(Math.max(0, inkSpread), mod * 0.5) : 0;
  return {
    t: "bars",
    fill,
    rects: code.rects.map(([rx, ry, rw, rh]) => [x + rx * mod + cut / 2, y + ry * ky, rw * mod - cut, rh * ky]),
  };
}
