import { beforeAll, describe, expect, it } from "vitest";
import { scenesToPdf } from "@/lib/pdf";
import { buildContent, buildSingle, colorWarnings, DEFAULT_SINGLE, type SingleDesign } from "@/lib/single";
import { decode, loadFonts, renderPdf } from "./helpers";

beforeAll(loadFonts);
const RED = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";
const qr = (o: Partial<SingleDesign>): SingleDesign => ({ ...DEFAULT_SINGLE, symbology: "qrcode", kind: "url", fields: { url: "example.com/ยา/500" }, ...o });

async function scan(d: SingleDesign) {
  const r = buildSingle(d);
  const [p] = await renderPdf(await scenesToPdf(1, () => r.scene!, { title: "t" }), 300);
  return (await decode(p.image)).map((f) => f.text);
}

describe("QR ปรับแต่งแล้วต้องยังสแกนได้", () => {
  for (const qrStyle of ["square", "rounded", "dots"] as const)
    for (const logo of [null, RED])
      it(`${qrStyle}${logo ? " + โลโก้" : ""}`, async () => {
        expect(await scan(qr({ qrStyle, logo, caption: "สแกนเพื่อดูวิธีใช้ยา" }))).toEqual(["https://example.com/ยา/500"]);
      });
});

it("เนื้อหา QR สำเร็จรูป", () => {
  expect(buildContent(qr({ kind: "wifi", fields: { ssid: "Ward;1", wifiPass: "a:b" } }))).toBe("WIFI:T:WPA;S:Ward\\;1;P:a\\:b;;");
  expect(buildContent(qr({ kind: "tel", fields: { tel: "02-123 4567" } }))).toBe("tel:021234567");
  expect(buildContent(qr({ kind: "vcard", fields: { vName: "สมชาย" } }))).toContain("FN:สมชาย");
  expect(buildContent(qr({ kind: "url", fields: { url: "http://a.b" } }))).toBe("http://a.b");
});

it("เตือนสีที่สแกนไม่ได้", () => {
  expect(colorWarnings("#000000", "#ffffff")).toEqual([]);
  expect(colorWarnings("#ffffff", "#000000")[0].level).toBe("error");
  expect(colorWarnings("#cc0000", "#ffffff")[0].text).toContain("แสงแดง");
});

it("รหัสใต้โค้ดต้องแสดงครบ ไม่ถูกตัด", () => {
  const code = "HOSPITAL-WARD7-1004-087-0222-LOT-A1234567-EXP-20271231";
  for (const symbology of ["code128", "datamatrix", "qrcode"] as const) {
    const { scene } = buildSingle({ ...DEFAULT_SINGLE, symbology, fields: { text: code } });
    const shown = scene!.ops.flatMap((o) => (o.t === "text" ? [o.line.text] : [])).join("");
    expect(shown).toBe(code);
  }
});
