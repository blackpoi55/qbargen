import type { FontId } from "./fonts";
import { layoutLabel, type Item, type LabelDesign, type LabelWarning } from "./label";
import { translate, type Op, type Scene } from "./scene";
import { fitLine } from "./text";
import { getFont } from "./fonts";

export interface SheetSettings {
  paperW: number;
  paperH: number;
  cols: number;
  rows: number;
  /** fit = แบ่งเต็มพื้นที่กระดาษ, fixed = กำหนดขนาดป้ายเอง */
  sizeMode: "fit" | "fixed";
  labelW: number;
  labelH: number;
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
  gapX: number;
  gapY: number;
  /** ขึ้นหน้าใหม่เมื่อเปลี่ยนรายการ */
  groupByItem: boolean;
  /** เว้นดวงที่ใช้ไปแล้วในหน้าแรก */
  skip: number;
  showHeader: boolean;
  headerLeft: string;
  headerRight: string;
  /** 0 = ไม่ปรับ (เลเซอร์/อิงก์เจ็ต) */
  dpi: number;
}

export interface Grid {
  labelW: number;
  labelH: number;
  cells: { x: number; y: number }[];
  error: string | null;
}

export function computeGrid(s: SheetSettings): Grid {
  const fit = s.sizeMode === "fit";
  const labelW = fit ? (s.paperW - s.marginLeft - s.marginRight - s.gapX * (s.cols - 1)) / s.cols : s.labelW;
  const labelH = fit ? (s.paperH - s.marginTop - s.marginBottom - s.gapY * (s.rows - 1)) / s.rows : s.labelH;
  const cells: Grid["cells"] = [];
  for (let r = 0; r < s.rows; r++) {
    for (let c = 0; c < s.cols; c++) {
      cells.push({ x: s.marginLeft + c * (labelW + s.gapX), y: s.marginTop + r * (labelH + s.gapY) });
    }
  }
  const right = s.marginLeft + s.cols * labelW + (s.cols - 1) * s.gapX;
  const bottom = s.marginTop + s.rows * labelH + (s.rows - 1) * s.gapY;
  let error: string | null = null;
  if (!(labelW >= 8 && labelH >= 6)) error = "ป้ายเล็กเกินไป ให้ลดจำนวนแถว คอลัมน์ หรือขอบกระดาษ";
  else if (right > s.paperW + 0.11 || bottom > s.paperH + 0.11) error = "ป้ายล้นกระดาษ ให้ลดขนาดป้าย จำนวน หรือระยะห่าง";
  return { labelW, labelH, cells, error };
}

export interface Slot {
  item: Item;
  itemIndex: number;
  n: number;
  total: number;
  cell: number;
}
export type Page = Slot[];

export function paginate(items: Item[], s: SheetSettings): Page[] {
  const perPage = s.cols * s.rows;
  const pages: Page[] = [];
  let page: Page = [];
  let cell = Math.min(Math.max(0, s.skip), perPage - 1);
  const flush = () => {
    if (page.length) pages.push(page);
    page = [];
    cell = 0;
  };
  items.forEach((item, itemIndex) => {
    if (s.groupByItem && page.length) flush();
    for (let n = 1; n <= item.qty; n++) {
      if (cell >= perPage) flush();
      page.push({ item, itemIndex, n, total: item.qty, cell: cell++ });
    }
  });
  flush();
  return pages;
}

export function fillTokens(tpl: string, t: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in t ? String(t[k]) : m));
}

/** ประกอบ 1 หน้ากระดาษ */
export function pageScene(
  page: Page,
  ctx: { index: number; pages: number; items: number; date: string },
  d: LabelDesign,
  s: SheetSettings,
  grid = computeGrid(s),
): Scene {
  const ops: Op[] = [{ t: "rect", x: 0, y: 0, w: s.paperW, h: s.paperH, fill: "#ffffff" }];
  if (s.showHeader && page.length) ops.push(...header(page, ctx, d.font, s));
  for (const slot of page) {
    const { x, y } = grid.cells[slot.cell];
    const label = layoutLabel(slot.item, { n: slot.n, total: slot.total }, d, grid.labelW, grid.labelH, s.dpi);
    ops.push(...translate(label.ops, x, y));
  }
  return { w: s.paperW, h: s.paperH, ops };
}

function header(page: Page, ctx: { index: number; pages: number; items: number; date: string }, font: FontId, s: SheetSettings): Op[] {
  const first = page[0];
  const tokens = {
    item: first.itemIndex + 1,
    items: ctx.items,
    page: ctx.index + 1,
    pages: ctx.pages,
    name: first.item.name,
    code: first.item.code,
    qty: first.total,
    date: ctx.date,
  };
  const y = Math.max(4, s.marginTop - 3.5);
  const width = s.paperW - s.marginLeft - s.marginRight;
  const ops: Op[] = [];
  let rightW = 0;
  const right = fillTokens(s.headerRight, tokens).trim();
  if (right) {
    const t = fitLine(getFont(font, false), right, 9, width * 0.4);
    rightW = t.line.width + 4;
    ops.push({ t: "text", x: s.paperW - s.marginRight - t.line.width, y, line: t.line, sizePt: t.sizePt, font, bold: false, fill: "#000000" });
  }
  const left = fillTokens(s.headerLeft, tokens).trim();
  if (left) {
    const t = fitLine(getFont(font, true), left, 12, width - rightW);
    ops.push({ t: "text", x: s.marginLeft, y, line: t.line, sizePt: t.sizePt, font, bold: true, fill: "#000000" });
  }
  return ops;
}

export interface ItemIssue {
  itemId: string;
  name: string;
  code: string;
  warnings: LabelWarning[];
}

/** ตรวจ 1 รายการ (ดวงเดียวก็พอ เพราะทุกดวงเนื้อหาเหมือนกัน) */
export function checkItem(item: Item, d: LabelDesign, s: SheetSettings, grid: Grid): ItemIssue | null {
  const { warnings } = layoutLabel(item, { n: item.qty, total: item.qty }, d, grid.labelW, grid.labelH, s.dpi);
  return warnings.length ? { itemId: item.id, name: item.name, code: item.code, warnings } : null;
}
