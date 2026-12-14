import type { LabelDesign } from "./label";
import type { SheetSettings } from "./sheet";

export const DEFAULT_DESIGN: LabelDesign = {
  symbology: "code128",
  ecc: "M",
  layout: "stack",
  align: "left",
  font: "sarabun",
  brand: "",
  showName: true,
  showDetail: true,
  showCodeLine: true,
  codePrefix: "Code: ",
  showLotExp: true,
  showHuman: true,
  showCounter: true,
  brandPt: 9,
  namePt: 13,
  textPt: 10,
  humanPt: 11,
  barHeight: 15,
  maxModule: 0.38,
  codeSize: 22,
  inkSpread: 0,
  padding: 4,
  border: "dashed",
  ink: "#000000",
};

const A4 = { paperW: 210, paperH: 297 };

export const DEFAULT_SHEET: SheetSettings = {
  ...A4,
  cols: 2,
  rows: 5,
  sizeMode: "fit",
  labelW: 92,
  labelH: 50.6,
  marginTop: 10,
  marginRight: 10,
  marginBottom: 10,
  marginLeft: 10,
  gapX: 6,
  gapY: 6,
  groupByItem: true,
  skip: 0,
  showHeader: true,
  headerLeft: "{name}  |  รายการ {item}/{items}",
  headerRight: "{qty} ดวง",
  dpi: 0,
};

export interface Template {
  id: string;
  name: string;
  note: string;
  group: "a4" | "roll";
  design: Partial<LabelDesign>;
  sheet: Partial<SheetSettings>;
}

const noMargin = { marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0 };
const roll = (w: number, h: number): Partial<SheetSettings> => ({
  paperW: w, paperH: h, cols: 1, rows: 1, sizeMode: "fit", ...noMargin, gapX: 0, gapY: 0,
  showHeader: false, groupByItem: false, dpi: 203,
});

/** เทมเพลตสำเร็จรูป เลือกแล้วเปลี่ยนเฉพาะขนาดและการจัดวาง ไม่แตะข้อมูลยา */
export const TEMPLATES: Template[] = [
  {
    id: "a4-2x5", name: "ป้ายยาใหญ่", note: "A4 · 10 ดวง · 92×50.6 มม.", group: "a4",
    design: {}, sheet: {},
  },
  {
    id: "a4-3x7", name: "สติกเกอร์ A4 21 ดวง", note: "A4 · 63.5×38.1 มม.", group: "a4",
    design: { brandPt: 7, namePt: 10, textPt: 8, humanPt: 9, barHeight: 10, maxModule: 0.33, codeSize: 16, padding: 3, border: "none" },
    sheet: { cols: 3, rows: 7, sizeMode: "fixed", labelW: 63.5, labelH: 38.1, marginTop: 15.1, marginLeft: 7.2, marginRight: 7.2, marginBottom: 15.1, gapX: 2.5, gapY: 0, showHeader: false, groupByItem: false },
  },
  {
    id: "a4-3x8", name: "สติกเกอร์ A4 24 ดวง", note: "A4 · 70×37 มม.", group: "a4",
    design: { brandPt: 7, namePt: 10, textPt: 8, humanPt: 9, barHeight: 10, maxModule: 0.33, codeSize: 16, padding: 4, border: "none" },
    sheet: { cols: 3, rows: 8, sizeMode: "fixed", labelW: 70, labelH: 37, marginTop: 0.5, marginLeft: 0, marginRight: 0, marginBottom: 0.5, gapX: 0, gapY: 0, showHeader: false, groupByItem: false },
  },
  {
    id: "a4-5x13", name: "สติกเกอร์ A4 65 ดวง", note: "A4 · 38.1×21.2 มม. · Data Matrix", group: "a4",
    design: { symbology: "datamatrix", layout: "side", brandPt: 5, namePt: 7, textPt: 5.5, humanPt: 5.5, codeSize: 11, padding: 1.8, border: "none", showCodeLine: true, showHuman: false, showCounter: false },
    sheet: { cols: 5, rows: 13, sizeMode: "fixed", labelW: 38.1, labelH: 21.2, marginTop: 10.7, marginLeft: 4.7, marginRight: 4.7, marginBottom: 10.7, gapX: 2.5, gapY: 0, showHeader: false, groupByItem: false },
  },
  {
    id: "roll-100x50", name: "ซองยา 100×50", note: "ม้วนสติกเกอร์ · 203 dpi", group: "roll",
    design: { namePt: 14, textPt: 11, border: "none", padding: 4 }, sheet: roll(100, 50),
  },
  {
    id: "roll-80x50", name: "ซองยา 80×50", note: "ม้วนสติกเกอร์ · 203 dpi", group: "roll",
    design: { namePt: 13, textPt: 10, border: "none", padding: 3.5 }, sheet: roll(80, 50),
  },
  {
    id: "roll-50x30", name: "กล่องยา 50×30", note: "ม้วนสติกเกอร์ · 203 dpi", group: "roll",
    design: { brandPt: 6, namePt: 9, textPt: 7, humanPt: 8, barHeight: 9, maxModule: 0.26, codeSize: 13, padding: 2, border: "none", showCodeLine: false, showCounter: false },
    sheet: roll(50, 30),
  },
  {
    id: "roll-40x20", name: "หลอด/แอมพูล 40×20", note: "ม้วนสติกเกอร์ · Data Matrix", group: "roll",
    design: { symbology: "datamatrix", layout: "side", brandPt: 5, namePt: 7.5, textPt: 6, humanPt: 5.5, codeSize: 12, padding: 1.5, border: "none", showHuman: false, showCounter: false },
    sheet: roll(40, 20),
  },
];

export const PAPERS = [
  { id: "a4", label: "A4", w: 210, h: 297 },
  { id: "a5", label: "A5", w: 148, h: 210 },
  { id: "a3", label: "A3", w: 297, h: 420 },
  { id: "letter", label: "Letter", w: 215.9, h: 279.4 },
];

const symbologyOf = (t: Template | undefined) => t?.design.symbology ?? DEFAULT_DESIGN.symbology;

/**
 * เริ่มจากค่าตั้งต้นเสมอ แต่คงหัวป้ายและฟอนต์ไว้
 * ชนิดโค้ดใช้ตามเทมเพลต เว้นแต่ผู้ใช้เปลี่ยนเองจากเทมเพลตเดิม
 */
export function applyTemplate(
  t: Template,
  current: LabelDesign,
  previous?: Template,
): { design: LabelDesign; sheet: SheetSettings } {
  const design = { ...DEFAULT_DESIGN, ...t.design, brand: current.brand, font: current.font, ecc: current.ecc, inkSpread: current.inkSpread };
  if (current.symbology !== symbologyOf(previous)) design.symbology = current.symbology;
  return { design, sheet: { ...DEFAULT_SHEET, ...t.sheet } };
}
