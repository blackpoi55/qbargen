import { readFileSync } from "node:fs";
import { readSheet } from "read-excel-file/node";
import { expect, it } from "vitest";
import { analyze, decodeText, parseJob, parseText, sequence, toItems } from "@/lib/importer";
import { fixThaiLayout } from "@/lib/keyboard";
import type { Item } from "@/lib/label";

const mk = (p: Partial<Item>): Item => ({ id: "x", code: "", name: "", detail: "", lot: "", exp: "", qty: 1, ...p });

it("จับคู่หัวตารางไทยและอังกฤษ", () => {
  const t = analyze(parseText("ลำดับ\tรหัสยา\tชื่อยา\tความแรง\tLot\tวันหมดอายุ\tจำนวน\n1\t1004-087-0222\tPara\t500 mg\tA1\t12/2027\t10"));
  expect(toItems(t, mk, 1)).toEqual([mk({ code: "1004-087-0222", name: "Para", detail: "500 mg", lot: "A1", exp: "12/2027", qty: 10 })]);
});
it("ไม่มีหัวตาราง", () => {
  const t = analyze(parseText("1004-087-0222\tClip 9\t10\n1004-087-1483\tClick'a V\t5"));
  expect(t.hasHeader).toBe(false);
  expect(toItems(t, mk, 1).map((i) => [i.code, i.name, i.qty])).toEqual([["1004-087-0222", "Clip 9", 10], ["1004-087-1483", "Click'a V", 5]]);
});
it("รหัสอย่างเดียวบรรทัดละรหัส คงเลข 0 นำหน้า", () => {
  expect(toItems(analyze(parseText("00123\n00124")), mk, 3).map((i) => [i.code, i.qty])).toEqual([["00123", 3], ["00124", 3]]);
});
it("อ่าน CSV ภาษาไทยแบบ windows-874", () => {
  expect(decodeText(new Uint8Array([0xc2, 0xd2]).buffer)).toBe("ยา");
  expect(decodeText(new TextEncoder().encode("ยา").buffer as ArrayBuffer)).toBe("ยา");
});
it("รันเลข", () => {
  expect(sequence({ prefix: "OR-", start: 9, digits: 4, suffix: "", count: 3, step: 1 })).toEqual(["OR-0009", "OR-0010", "OR-0011"]);
});
it("เครื่องยิงตอนแป้นเป็นภาษาไทย", () => {
  expect(fixThaiLayout("ๅจจภขจคึข////")).toEqual({ text: "1004-087-2222", fixed: true });
  expect(fixThaiLayout("1004-087")).toEqual({ text: "1004-087", fixed: false });
});
it("ไฟล์งานที่เสียหายหรือไม่ใช่ของเราต้องไม่ผ่าน", () => {
  expect(() => parseJob("{}", mk)).toThrow();
  expect(() => parseJob("nope", mk)).toThrow();
  const j = parseJob(JSON.stringify({ app: "qbargen", items: [{ code: 12, qty: "3" }], design: { font: "x", padding: "big" }, sheet: { cols: 9999 } }), mk);
  expect(j.items[0]).toMatchObject({ code: "12", qty: 3 });
  expect([j.design.font, j.design.padding, j.sheet.cols]).toEqual(["sarabun", 4, 30]);
});
it("ไฟล์ต้นแบบ: แผ่นแรกว่าง หัวตารางจับคู่ครบทุกช่อง และตัวอย่างนำเข้าได้ตรง", async () => {
  const file = readFileSync("public/qbargen-template.xlsx");
  const text = (rows: unknown[][]) => rows.map((r) => r.map((c) => (c == null ? "" : String(c))));
  const first = analyze(text(await readSheet(file)));
  expect(first.hasHeader).toBe(true);
  expect(first.rows).toHaveLength(1);
  expect(first.mapping).toEqual({ code: 0, name: 1, detail: 2, lot: 3, exp: 4, qty: 5 });
  const example = analyze(text((await readSheet(file, 2)).slice(0, 4)));
  expect(toItems(example, mk, 1).map((i) => [i.code, i.exp, i.qty])).toEqual([["00123", "31/12/2027", 10], ["1004-087-0001", "06/2027", 5], ["DRUG-0003", "", 20]]);
});
