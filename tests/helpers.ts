import { readFileSync } from "node:fs";
import { PDFiumLibrary } from "@hyzyla/pdfium";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { FONTS, fontFile, registerFont } from "@/lib/fonts";

export function loadFonts() {
  for (const f of FONTS) {
    for (const bold of [false, true]) {
      registerFont(f.id, bold, new Uint8Array(readFileSync(`public/fonts/${fontFile(f.id, bold)}`)));
    }
  }
  prepareZXingModule({ overrides: { wasmBinary: readFileSync("public/zxing_reader.wasm").buffer as ArrayBuffer } });
}

/** เรนเดอร์ PDF จริงด้วย PDFium (ตัวเดียวกับใน Chrome) */
export async function renderPdf(bytes: Uint8Array, dpi: number) {
  const lib = await PDFiumLibrary.init();
  const doc = await lib.loadDocument(Buffer.from(bytes));
  const pages: { image: ImageData; text: string }[] = [];
  for (const page of doc.pages()) {
    const r = await page.render({ scale: dpi / 72, render: "bitmap" });
    pages.push({
      image: { data: new Uint8ClampedArray(r.data), width: r.width, height: r.height, colorSpace: "srgb" } as ImageData,
      text: page.getText(),
    });
  }
  doc.destroy();
  lib.destroy();
  return pages;
}

export const decode = (img: ImageData) =>
  readBarcodes(img, { tryHarder: true, maxNumberOfSymbols: 255, textMode: "Plain" });
