import { encode, readability, type Readability } from "./barcode";
import { layoutLabel, type Item, type LabelDesign } from "./label";
import { buildSingle, type SingleDesign } from "./single";
import { SYMBOLOGIES, validate, type Symbology, type SymbologyId } from "./symbologies";

export interface Comparison {
  sym: Symbology;
  /** null = ใช้กับข้อมูลนี้ไม่ได้ */
  moduleMm: number | null;
  level: Readability | "unusable";
  reason?: string;
}

const RANK = { good: 0, fair: 1, poor: 2, unusable: 3 } as const;

/** เทียบทุกชนิดโค้ดกับข้อมูลจริงบนป้ายขนาดจริง ใช้รายการที่แย่ที่สุดเป็นตัวตัดสิน */
export function compareForLabel(items: Item[], d: LabelDesign, W: number, H: number, dpi: number): Comparison[] {
  // รหัสยิ่งยาวยิ่งแย่ ตรวจเฉพาะตัวแทนที่ยาวสุดเพื่อให้เร็วกับงานหลายพันรายการ
  const worst = [...items].filter((i) => i.code.trim()).sort((a, b) => b.code.length - a.code.length).slice(0, 4);
  return SYMBOLOGIES.map((sym) => {
    if (!worst.length) return { sym, moduleMm: null, level: "unusable", reason: "ยังไม่มีข้อมูล" };
    // ตรวจกฎกับทุกรายการ (เร็ว) แต่เข้ารหัสจริงเฉพาะตัวแทน
    for (const i of items) {
      if (!i.code.trim()) continue;
      const v = validate(sym.id, i.code);
      if (!v.ok) return { sym, moduleMm: null, level: "unusable", reason: v.error };
    }
    for (const i of worst) {
      const e = encode(sym.id, i.code, d.ecc);
      if (!e.ok) return { sym, moduleMm: null, level: "unusable", reason: e.error };
    }
    const m = Math.min(...worst.map((i) => layoutLabel(i, { n: 1, total: i.qty }, { ...d, symbology: sym.id }, W, H, dpi).moduleMm));
    if (m <= 0) return { sym, moduleMm: null, level: "unusable", reason: "ที่ว่างบนป้ายไม่พอ" };
    return { sym, moduleMm: m, level: readability(sym.kind, m) };
  });
}

export function compareForSingle(d: SingleDesign, content: string): Comparison[] {
  return SYMBOLOGIES.map((sym) => {
    const e = encode(sym.id, content, d.ecc);
    if (!e.ok) return { sym, moduleMm: null, level: "unusable", reason: e.error };
    const r = buildSingle({ ...d, symbology: sym.id, kind: "text", fields: { text: content }, logo: null, caption: "" });
    return { sym, moduleMm: r.moduleMm, level: readability(sym.kind, r.moduleMm) };
  });
}

/** ชนิดที่ควรใช้แทนเมื่อชนิดปัจจุบันเส้นถี่เกิน เรียงจากที่เครื่องสแกนทั่วไปรองรับมากที่สุด */
const PREFER: SymbologyId[] = ["code128", "itf", "datamatrix", "qrcode", "datamatrixrect", "pdf417", "azteccode"];

export function recommend(list: Comparison[], current: SymbologyId): Comparison | null {
  const now = list.find((c) => c.sym.id === current);
  if (!now || now.level === "good") return null;
  const better = PREFER.map((id) => list.find((c) => c.sym.id === id)!)
    .filter((c) => RANK[c.level] < RANK[now.level])
    .sort((a, b) => RANK[a.level] - RANK[b.level]);
  return better[0] ?? null;
}
