/** รายการชนิดโค้ดที่รองรับ พร้อมกฎตรวจข้อมูลก่อนสร้าง */

export type SymbologyId =
  | "code128"
  | "code39"
  | "code93"
  | "codabar"
  | "itf"
  | "ean13"
  | "ean8"
  | "upca"
  | "itf14"
  | "gs1-128"
  | "qrcode"
  | "microqr"
  | "gs1qr"
  | "datamatrix"
  | "datamatrixrect"
  | "gs1datamatrix"
  | "pdf417"
  | "micropdf417"
  | "azteccode";

export interface Symbology {
  id: SymbologyId;
  label: string;
  /** encoder name ใน bwip-js */
  bcid: string;
  kind: "1d" | "2d";
  /** ใช้กับงานแบบไหน */
  use: string;
  sample: string;
  /** ระยะขาวรอบโค้ดขั้นต่ำ หน่วยเป็น module */
  quiet: number;
}

export const SYMBOLOGIES: Symbology[] = [
  // แบบเส้น: ยิ่งข้อความยาว เส้นยิ่งถี่
  { id: "code128", label: "Code 128", bcid: "code128", kind: "1d", use: "รหัสยา รหัสสินค้าทั่วไป", sample: "1004-087-0222", quiet: 10 },
  { id: "code39", label: "Code 39", bcid: "code39", kind: "1d", use: "ระบบเก่า ครุภัณฑ์", sample: "ASSET-001", quiet: 10 },
  { id: "code93", label: "Code 93", bcid: "code93", kind: "1d", use: "สั้นกว่า Code 39", sample: "ASSET-001", quiet: 10 },
  { id: "codabar", label: "Codabar", bcid: "rationalizedCodabar", kind: "1d", use: "ห้องแล็บ ธนาคารเลือด", sample: "A1234567B", quiet: 10 },
  { id: "itf", label: "ITF (2 of 5)", bcid: "interleaved2of5", kind: "1d", use: "ตัวเลขล้วน เส้นห่างกว่า", sample: "1004087022", quiet: 10 },
  { id: "ean13", label: "EAN-13", bcid: "ean13", kind: "1d", use: "สินค้าขายปลีก 13 หลัก", sample: "8850000000010", quiet: 11 },
  { id: "ean8", label: "EAN-8", bcid: "ean8", kind: "1d", use: "สินค้าชิ้นเล็ก 8 หลัก", sample: "88500010", quiet: 7 },
  { id: "upca", label: "UPC-A", bcid: "upca", kind: "1d", use: "สินค้าสหรัฐฯ 12 หลัก", sample: "012345678905", quiet: 9 },
  { id: "itf14", label: "ITF-14", bcid: "itf14", kind: "1d", use: "ลังสินค้า 14 หลัก", sample: "18850000000017", quiet: 10 },
  { id: "gs1-128", label: "GS1-128", bcid: "gs1-128", kind: "1d", use: "ขนส่ง Lot และวันหมดอายุ", sample: "(01)08850000000010(10)LOT123", quiet: 10 },
  // แบบจุด: ข้อความยาวได้โดยไม่ต้องบีบเส้น
  { id: "qrcode", label: "QR Code", bcid: "qrcode", kind: "2d", use: "ข้อความยาว ภาษาไทย มือถือ", sample: "https://example.com", quiet: 4 },
  { id: "datamatrix", label: "Data Matrix", bcid: "datamatrix", kind: "2d", use: "ป้ายเล็ก หลอดยา แอมพูล", sample: "1004-087-0222", quiet: 2 },
  { id: "datamatrixrect", label: "Data Matrix ผืนผ้า", bcid: "datamatrixrectangular", kind: "2d", use: "ป้ายแคบยาว รอบขวดยา", sample: "1004-087-0222", quiet: 2 },
  { id: "microqr", label: "Micro QR", bcid: "microqrcode", kind: "2d", use: "รหัสสั้น พื้นที่เล็กมาก", sample: "1004087", quiet: 2 },
  { id: "gs1datamatrix", label: "GS1 Data Matrix", bcid: "gs1datamatrix", kind: "2d", use: "ยา: GTIN + Lot + วันหมดอายุ", sample: "(01)08850000000010(17)271231(10)LOT123", quiet: 2 },
  { id: "gs1qr", label: "GS1 QR", bcid: "gs1qrcode", kind: "2d", use: "GTIN + Lot ในรูปแบบ QR", sample: "(01)08850000000010(17)271231(10)LOT123", quiet: 4 },
  { id: "pdf417", label: "PDF417", bcid: "pdf417", kind: "2d", use: "ข้อมูลยาว เอกสาร บัตร", sample: "DOC-2026-0001", quiet: 2 },
  { id: "micropdf417", label: "Micro PDF417", bcid: "micropdf417", kind: "2d", use: "แถบเตี้ย ข้อมูลปานกลาง", sample: "DOC-2026-0001", quiet: 1 },
  { id: "azteccode", label: "Aztec", bcid: "azteccode", kind: "2d", use: "ตั๋ว บัตรโดยสาร", sample: "TICKET-0001", quiet: 2 },
];

const BY_ID = new Map(SYMBOLOGIES.map((s) => [s.id, s]));

export function getSymbology(id: SymbologyId): Symbology {
  const s = BY_ID.get(id);
  if (!s) throw new Error(`ไม่รู้จักชนิดโค้ด: ${id}`);
  return s;
}

export function isSymbologyId(v: unknown): v is SymbologyId {
  return typeof v === "string" && BY_ID.has(v as SymbologyId);
}

/** เลขตรวจสอบ mod 10 แบบ GS1 (คำนวณจากตัวเลขที่ยังไม่รวม check digit) */
export function gs1CheckDigit(digits: string): string {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    sum += Number(digits[digits.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  }
  return String((10 - (sum % 10)) % 10);
}

const isGs1 = (id: SymbologyId) => id === "gs1-128" || id === "gs1datamatrix" || id === "gs1qr";

const FIXED_LENGTH: Partial<Record<SymbologyId, number>> = { ean13: 13, ean8: 8, upca: 12, itf14: 14 };

export type Validation = { ok: true; value: string } | { ok: false; error: string };

/** ตรวจข้อมูล และเติม check digit ให้ถ้าขาด คืนค่าที่จะถูกเข้ารหัสจริง */
export function validate(id: SymbologyId, raw: string): Validation {
  const text = raw.trim();
  const sym = getSymbology(id);
  if (!text) return { ok: false, error: "ยังไม่ได้ใส่รหัส" };

  const len = FIXED_LENGTH[id];
  if (len) {
    // ไม่ตัดขีดทิ้งให้เอง เพราะรหัสที่สแกนได้จะไม่ตรงกับรหัสเดิม
    const digits = text;
    if (!/^\d+$/.test(digits)) return { ok: false, error: `${sym.label} ใส่ได้เฉพาะตัวเลข ไม่มีขีดหรือเว้นวรรค` };
    if (digits.length !== len && digits.length !== len - 1) {
      return { ok: false, error: `${sym.label} ต้องมี ${len} หลัก (หรือ ${len - 1} หลักแล้วระบบเติมเลขตรวจสอบให้) ตอนนี้มี ${digits.length}` };
    }
    const body = digits.slice(0, len - 1);
    const check = gs1CheckDigit(body);
    if (digits.length === len && digits[len - 1] !== check) {
      return { ok: false, error: `เลขตรวจสอบหลักสุดท้ายไม่ถูกต้อง ควรเป็น ${check}` };
    }
    return { ok: true, value: body + check };
  }

  if (id === "code128" && !/^[\x20-\x7e]+$/.test(text)) {
    return { ok: false, error: "Code 128 ใช้ภาษาไทยไม่ได้ ให้ใช้ QR Code แทน" };
  }
  if (id === "itf") {
    if (!/^\d+$/.test(text)) return { ok: false, error: "ITF ใส่ได้เฉพาะตัวเลข" };
    // เติม 0 เองไม่ได้ เพราะค่าที่สแกนจะไม่ตรงกับรหัสจริง
    if (text.length % 2) return { ok: false, error: "ITF ต้องมีจำนวนหลักเป็นเลขคู่" };
  }
  if (id === "codabar") {
    const up = text.toUpperCase();
    const full = /^[A-D].*[A-D]$/.test(up) ? up : `A${up}B`;
    if (!/^[A-D][0-9\-$:/.+]+[A-D]$/.test(full)) return { ok: false, error: "Codabar ใช้ได้เฉพาะตัวเลขและ - $ : / . +" };
    return { ok: true, value: full };
  }
  if (id === "microqr" && !/^[\x20-\x7e]+$/.test(text)) {
    return { ok: false, error: "Micro QR ใช้ภาษาไทยไม่ได้ ให้ใช้ QR Code แทน" };
  }
  if (id === "code39" || id === "code93") {
    const up = text.toUpperCase();
    if (!/^[0-9A-Z\-. $/+%]+$/.test(up)) {
      return { ok: false, error: `${sym.label} ใช้ได้เฉพาะ A-Z 0-9 และ - . $ / + % เว้นวรรค` };
    }
    return { ok: true, value: up };
  }
  if (isGs1(id)) {
    if (!/^(\(\d{2,4}\)[^()]+)+$/.test(text)) {
      return { ok: false, error: "รูปแบบ GS1 ต้องมีวงเล็บ เช่น (01)08850000000010(10)LOT123" };
    }
    const gtin = /\(01\)([^()]*)/.exec(text)?.[1];
    if (gtin !== undefined) {
      if (!/^\d{14}$/.test(gtin)) return { ok: false, error: `GTIN หลัง (01) ต้องมี 14 หลัก ตอนนี้มี ${gtin.length}` };
      const check = gs1CheckDigit(gtin.slice(0, 13));
      if (gtin[13] !== check) return { ok: false, error: `เลขตรวจสอบของ GTIN ไม่ถูกต้อง หลักสุดท้ายควรเป็น ${check}` };
    }
  }
  return { ok: true, value: text };
}

/**
 * ค่าที่สแกนได้ตรงกับค่าที่เข้ารหัสไว้หรือไม่
 * เทียบแบบตรงตัวเสมอ ยกเว้นความต่างที่เกิดจากตัวสแกนเองของ GS1 และ UPC-A เท่านั้น
 * (ป้ายยาห้ามเดาว่า "ใกล้เคียง" คือถูก)
 */
export function matchesScan(id: SymbologyId, encoded: string, scanned: string): boolean {
  const got = scanned.trim();
  if (got === encoded) return true;
  if (isGs1(id)) {
    const plain = (v: string) => v.replace(/^\](C1|d2|e0|Q3)/, "").replace(/[()\x1d\u241d]/g, "");
    return plain(got) === plain(encoded);
  }
  // เครื่องยิงบางรุ่นตัดอักษรเริ่ม/จบของ Codabar ออก
  if (id === "codabar") return got.toUpperCase() === encoded || got === encoded.slice(1, -1);
  // เครื่องสแกนหลายรุ่นรายงาน UPC-A เป็น EAN-13 ที่มี 0 นำหน้า
  if (id === "upca") return got === `0${encoded}`;
  return false;
}
