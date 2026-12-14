import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument, PDFHexString, PDFOperator, PDFOperatorNames as N, PDFNumber, rgb,
  type PDFFont, type PDFImage, type PDFPage,
} from "pdf-lib";
import { fontKey, getFont } from "./fonts";
import type { Op, Scene } from "./scene";

const MM = 72 / 25.4;

function color(hex: string) {
  const v = parseInt(hex.slice(1), 16);
  return rgb(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255);
}

const num = (v: number) => PDFNumber.of(Math.round(v * 10000) / 10000);
const op = (name: N, ...args: (PDFNumber | PDFHexString | string)[]) => PDFOperator.of(name, args as never);

export interface PdfOptions {
  title: string;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

/** สร้าง PDF แบบเวกเตอร์ ข้อความค้นหาและคัดลอกได้ */
export async function scenesToPdf(total: number, sceneAt: (i: number) => Scene, opts: PdfOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(opts.title);
  doc.setCreator("QBarGen");
  const fonts = new Map<string, PDFFont>();
  const images = new Map<string, PDFImage>();

  for (let i = 0; i < total; i++) {
    opts.signal?.throwIfAborted();
    const scene = sceneAt(i);
    const page = doc.addPage([scene.w * MM, scene.h * MM]);
    const names = new Map<string, string>(); // ชื่อฟอนต์ในหน้านี้ ลงทะเบียนครั้งเดียวพอ
    for (const o of scene.ops) {
      if (o.t === "text") {
        const key = fontKey(o.font, o.bold);
        let f = fonts.get(key);
        if (!f) fonts.set(key, (f = await doc.embedFont(getFont(o.font, o.bold).bytes, { subset: false })));
        let name = names.get(key);
        if (!name) names.set(key, (name = page.node.newFontDictionary(f.name, f.ref).toString()));
        drawText(page, o, name, scene.h);
      } else if (o.t === "image") {
        let img = images.get(o.png);
        if (!img) images.set(o.png, (img = await doc.embedPng(o.png)));
        page.drawImage(img, { x: o.x * MM, y: (scene.h - o.y - o.h) * MM, width: o.w * MM, height: o.h * MM });
      } else {
        drawShape(page, o, scene.h);
      }
    }
    opts.onProgress?.(i + 1, total);
    // คืนจังหวะให้หน้าจอวาดและกดยกเลิกได้
    if (i % 4 === 3) await new Promise((r) => setTimeout(r));
  }
  return doc.save();
}

function setFill(page: PDFPage, hex: string) {
  const c = color(hex);
  page.pushOperators(op(N.NonStrokingColorRgb, num(c.red), num(c.green), num(c.blue)));
}

function drawShape(page: PDFPage, o: Exclude<Op, { t: "text" } | { t: "image" }>, H: number) {
  switch (o.t) {
    case "rect":
      page.drawRectangle({ x: o.x * MM, y: (H - o.y - o.h) * MM, width: o.w * MM, height: o.h * MM, color: color(o.fill) });
      return;
    case "border":
      page.drawRectangle({
        x: o.x * MM, y: (H - o.y - o.h) * MM, width: o.w * MM, height: o.h * MM,
        borderColor: color(o.stroke), borderWidth: o.width * MM, borderDashArray: o.dash?.map((d) => d * MM),
      });
      return;
    case "path":
      page.drawSvgPath(o.d, { x: o.x * MM, y: (H - o.y) * MM, scale: o.scale * MM, color: color(o.fill) });
      return;
    case "bars":
      // รวมทุกแท่งเป็นรูปเดียว กันรอยต่อบาง ๆ ระหว่างช่องของ QR
      page.pushOperators(op(N.PushGraphicsState));
      setFill(page, o.fill);
      page.pushOperators(
        ...o.rects.map(([x, y, w, h]) => op(N.AppendRectangle, num(x * MM), num((H - y - h) * MM), num(w * MM), num(h * MM))),
        op(N.FillNonZero),
        op(N.PopGraphicsState),
      );
  }
}

const hex4 = (id: number) => id.toString(16).padStart(4, "0").toUpperCase();

function drawText(page: PDFPage, o: Extract<Op, { t: "text" }>, fontName: string, H: number) {
  page.pushOperators(op(N.PushGraphicsState));
  setFill(page, o.fill);
  // ActualText ทำให้คัดลอก/ค้นหาภาษาไทยได้ครบ แม้ฟอนต์จะสลับรูปวรรณยุกต์
  page.pushOperators(
    op(N.BeginMarkedContentSequence, "/Span", `<</ActualText ${PDFHexString.fromText(o.line.text).toString()}>>`),
    op(N.BeginText),
    op(N.SetFontAndSize, fontName, num(o.sizePt)),
  );
  for (const g of o.line.glyphs) {
    page.pushOperators(
      op(N.SetTextMatrix, num(1), num(0), num(0), num(1), num((o.x + g.x) * MM), num((H - o.y + g.y) * MM)),
      op(N.ShowText, PDFHexString.of(hex4(g.id))),
    );
  }
  page.pushOperators(op(N.EndText), op(N.EndMarkedContent), op(N.PopGraphicsState));
}

