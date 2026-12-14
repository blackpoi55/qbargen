import { writeFileSync, mkdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Item } from "@/lib/label";
import { layoutLabel } from "@/lib/label";
import { scenesToPdf } from "@/lib/pdf";
import { SAMPLE_ROWS } from "@/lib/sample";
import { checkItem, computeGrid, pageScene, paginate } from "@/lib/sheet";
import { applyTemplate, DEFAULT_DESIGN, DEFAULT_SHEET, TEMPLATES } from "@/lib/templates";
import { breakable } from "@/lib/text";
import { decode, loadFonts, renderPdf } from "./helpers";

beforeAll(loadFonts);

const items: Item[] = SAMPLE_ROWS.map(([code, name], i) => ({
  id: String(i), code, name, detail: "", lot: "", exp: "", qty: 10,
}));
const drug: Item = {
  id: "d", code: "1004-087-0222", name: "พาราเซตามอล (Paracetamol) 500 มก.",
  detail: "กินครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เวลาปวดหรือมีไข้", lot: "A1234", exp: "12/2027", qty: 1,
};

async function build(list: Item[], design = DEFAULT_DESIGN, sheet = DEFAULT_SHEET) {
  const pages = paginate(list, sheet);
  const grid = computeGrid(sheet);
  const ctx = { pages: pages.length, items: list.length, date: "14/12/2026" };
  return scenesToPdf(pages.length, (i) => pageScene(pages[i], { ...ctx, index: i }, design, sheet, grid), { title: "t" });
}
const save = (name: string, b: Uint8Array) => {
  mkdirSync("test-output", { recursive: true });
  writeFileSync(`test-output/${name}.pdf`, b);
};

it("ไฟล์ตัวอย่าง 7 รายการ × 10 ดวง อ่านกลับได้ครบ 70 ดวง", async () => {
  const pdf = await build(items, { ...DEFAULT_DESIGN, brand: "OR-Careventory" });
  save("sample-70", pdf);
  const pages = await renderPdf(pdf, 200);
  expect(pages).toHaveLength(7);
  for (const [i, p] of pages.entries()) {
    const found = await decode(p.image);
    expect(found.map((f) => f.text)).toEqual(Array(10).fill(items[i].code));
    expect(p.text).toContain(items[i].name);
  }
});

describe("เทมเพลตทุกแบบ", () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s พิมพ์ป้ายยาไทยแล้วสแกนได้ ไม่มีข้อผิดพลาด", async (id, t) => {
    const { design, sheet } = applyTemplate(t, { ...DEFAULT_DESIGN, brand: "โรงพยาบาลตัวอย่าง" });
    expect(computeGrid(sheet).error).toBeNull();
    const list = [{ ...drug, qty: Math.min(6, sheet.cols * sheet.rows) }];
    const pdf = await build(list, design, sheet);
    save(id, pdf);
    const issues = list.flatMap((i) => checkItem(i, design, sheet, computeGrid(sheet))?.warnings ?? []);
    expect(issues.filter((w) => w.level === "error")).toEqual([]);
    const pages = await renderPdf(pdf, 300);
    const found = (await Promise.all(pages.map((p) => decode(p.image)))).flat();
    expect(found.map((f) => f.text)).toEqual(Array(list[0].qty).fill(drug.code));
  });
});

describe("แบ่งหน้า", () => {
  it("แยกหน้าตามรายการ และเว้นดวงที่ใช้แล้ว", () => {
    const two = items.slice(0, 2).map((i) => ({ ...i, qty: 3 }));
    expect(paginate(two, DEFAULT_SHEET).map((p) => p.length)).toEqual([3, 3]);
    const packed = paginate(two, { ...DEFAULT_SHEET, groupByItem: false, skip: 8 });
    expect(packed.map((p) => p.map((s) => s.cell))).toEqual([[8, 9], [0, 1, 2, 3]]);
  });
  it("เตือนเมื่อป้ายล้นกระดาษ", () => {
    expect(computeGrid({ ...DEFAULT_SHEET, sizeMode: "fixed", labelW: 120 }).error).toBeTruthy();
  });
});

describe("ความปลอดภัยของป้ายยา", () => {
  it("ไม่แยกตัวเลขกับหน่วยคนละบรรทัด", () => {
    const parts = breakable("พาราเซตามอล (Paracetamol) 500 มก. ทุก 4-6 ชั่วโมง 2.5 mL").map((s) => s.trim());
    expect(parts).toContain("(Paracetamol)");
    expect(parts).toContain("500 มก.");
    expect(parts).toContain("4-6 ชั่วโมง");
    expect(parts).toContain("2.5 mL");
    expect(breakable("ชั่วโมง ไม่เกินวันละ 8 เม็ด").some((p) => /ไม่\s?$/.test(p))).toBe(false);
  });
  it("ชื่อยาที่ยาวจนถูกตัดต้องขึ้นเป็นข้อผิดพลาด", () => {
    const r = layoutLabel({ ...drug, name: "Amoxicillin Clavulanate Potassium ".repeat(8) }, { n: 1, total: 1 }, DEFAULT_DESIGN, 50, 30);
    expect(r.warnings.some((w) => w.level === "error" && w.text.includes("ถูกตัด"))).toBe(true);
  });
  it("โค้ดเล็กเกินแบบไฟล์เดิมต้องถูกเตือน", () => {
    const r = layoutLabel(items[0], { n: 1, total: 1 }, { ...DEFAULT_DESIGN, maxModule: 0.134 }, 92, 50.6);
    expect(r.warnings.some((w) => w.text.includes("เล็กเกินไป"))).toBe(true);
  });
  it("ปัดแท่งให้ตรงจุดหัวพิมพ์ 203 dpi", () => {
    const r = layoutLabel(items[0], { n: 1, total: 1 }, DEFAULT_DESIGN, 80, 50, 203);
    const dots = r.moduleMm / (25.4 / 203);
    expect(Math.abs(dots - Math.round(dots))).toBeLessThan(1e-6);
  });
});
