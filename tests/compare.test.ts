import { beforeAll, expect, it } from "vitest";
import { compareForLabel, recommend } from "@/lib/compare";
import type { Item } from "@/lib/label";
import { scenesToPdf } from "@/lib/pdf";
import { layoutLabel } from "@/lib/label";
import { DEFAULT_DESIGN } from "@/lib/templates";
import { decode, loadFonts, renderPdf } from "./helpers";

beforeAll(loadFonts);
const long: Item = { id: "1", code: "HOSPITAL-WARD7-1004-087-0222-LOT-A1234567-EXP-20271231", name: "Paracetamol 500 mg", detail: "", lot: "", exp: "", qty: 1 };

it("ข้อความยาวบนป้ายเล็ก: บอกว่า Code 128 เส้นติดกัน และแนะนำชนิดที่อ่านง่ายกว่า", async () => {
  const list = compareForLabel([long], DEFAULT_DESIGN, 60, 40, 203);
  expect(list.find((c) => c.sym.id === "code128")!.level).toBe("poor");
  const rec = recommend(list, "code128")!;
  expect(rec.level).toBe("good");
  expect(rec.sym.kind).toBe("2d");
  // ตัวที่แนะนำต้องอ่านได้จริงที่ความละเอียดเครื่องพิมพ์ความร้อน 203 dpi
  const r = layoutLabel(long, { n: 1, total: 1 }, { ...DEFAULT_DESIGN, symbology: rec.sym.id }, 60, 40, 203);
  const [p] = await renderPdf(await scenesToPdf(1, () => ({ w: 60, h: 40, ops: [{ t: "rect", x: 0, y: 0, w: 60, h: 40, fill: "#ffffff" }, ...r.ops] }), { title: "t" }), 203);
  expect((await decode(p.image)).map((f) => f.text)).toEqual([long.code]);
});

it("รหัสสั้นที่อ่านง่ายอยู่แล้วไม่ต้องแนะนำ", () => {
  const list = compareForLabel([{ ...long, code: "1004-087-0222" }], DEFAULT_DESIGN, 92, 50.6, 0);
  expect(recommend(list, "code128")).toBeNull();
});

it("ชดเชยหมึกซึมทำให้แท่งบางลงแต่ยังอ่านได้", async () => {
  const d = { ...DEFAULT_DESIGN, inkSpread: 0.06 };
  const r = layoutLabel({ ...long, code: "1004-087-0222" }, { n: 1, total: 1 }, d, 92, 50.6);
  const [p] = await renderPdf(await scenesToPdf(1, () => ({ w: 92, h: 50.6, ops: r.ops }), { title: "t" }), 300);
  expect((await decode(p.image))[0].text).toBe("1004-087-0222");
});
