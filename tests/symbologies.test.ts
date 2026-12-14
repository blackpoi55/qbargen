import { beforeAll, describe, expect, it } from "vitest";
import { encode } from "@/lib/barcode";
import { scenesToPdf } from "@/lib/pdf";
import { codeOp } from "@/lib/label";
import { getSymbology, gs1CheckDigit, matchesScan, SYMBOLOGIES, validate } from "@/lib/symbologies";
import { decode, loadFonts, renderPdf } from "./helpers";

beforeAll(loadFonts);

describe("ทุกชนิดโค้ดต้องอ่านกลับได้จาก PDF", () => {
  it.each(SYMBOLOGIES.map((s) => [s.label, s] as const))("%s", async (_l, s) => {
    const enc = encode(s.id, s.sample);
    if (!enc.ok) throw new Error(enc.error);
    const { code } = enc;
    const m = 0.4;
    const h = code.kind === "2d" ? code.h * m : 15;
    const scene = { w: code.w * m + 12, h: h + 12, ops: [codeOp(code, 6, 6, m, h, "#000000")] };
    const [page] = await renderPdf(await scenesToPdf(1, () => scene, { title: "t" }), 300);
    const found = await decode(page.image);
    expect(found.map((f) => f.text)).toHaveLength(1);
    expect(matchesScan(s.id, code.value, found[0].text), `${found[0].format}: ${found[0].text}`).toBe(true);
  });
});

describe("ตรวจข้อมูล", () => {
  it("QR เก็บภาษาไทยได้", async () => {
    const enc = encode("qrcode", "พาราเซตามอล 500 มก. กินครั้งละ 1 เม็ด");
    if (!enc.ok) throw new Error(enc.error);
    const m = 0.5;
    const scene = { w: enc.code.w * m + 10, h: enc.code.h * m + 10, ops: [codeOp(enc.code, 5, 5, m, 0, "#000000")] };
    const [page] = await renderPdf(await scenesToPdf(1, () => scene, { title: "t" }), 300);
    expect((await decode(page.image))[0].text).toBe("พาราเซตามอล 500 มก. กินครั้งละ 1 เม็ด");
  });
  it("เติมและตรวจ check digit", () => {
    expect(gs1CheckDigit("400638133393")).toBe("1");
    expect(validate("ean13", "400638133393")).toEqual({ ok: true, value: "4006381333931" });
    expect(validate("ean13", "4006381333932").ok).toBe(false);
    expect(validate("ean13", "123").ok).toBe(false);
  });
  it("ปฏิเสธข้อมูลที่ชนิดโค้ดไม่รองรับ", () => {
    expect(validate("code128", "ยา").ok).toBe(false);
    expect(validate("code39", "a_b").ok).toBe(false);
    expect(validate("upca", "1004-087-0222").ok).toBe(false); // ห้ามแปลงรหัสยาเงียบ ๆ
    expect(validate("gs1-128", "0108850").ok).toBe(false);
    for (const s of SYMBOLOGIES) expect(validate(s.id, "  ").ok).toBe(false);
  });
  it("เทียบผลสแกนแบบตรงตัว ไม่ยอมให้รหัสคล้ายกันผ่าน", () => {
    expect(matchesScan("code128", "1004-087-0503", "1004-087-0509")).toBe(false);
    expect(matchesScan("code128", "012345678905", "12345678905")).toBe(false);
    expect(matchesScan("upca", "012345678905", "0012345678905")).toBe(true);
    expect(matchesScan("gs1-128", "(01)08850000000010(10)A", "]C1010885000000001010A")).toBe(true);
  });
  it("ทุกชนิดมีนิยามครบ", () => expect(SYMBOLOGIES.every((s) => getSymbology(s.id) === s)).toBe(true));
});
