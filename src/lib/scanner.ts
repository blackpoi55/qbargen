"use client";

import { prepareZXingModule, readBarcodes, type ReadResult } from "zxing-wasm/reader";
import { sceneToSvg, type Scene } from "./scene";

let ready = false;
function prepare() {
  if (ready) return;
  ready = true;
  // ใช้ไฟล์ในเว็บเราเอง ไม่โหลดจาก CDN
  prepareZXingModule({ overrides: { locateFile: (p: string) => (p.endsWith(".wasm") ? "/zxing_reader.wasm" : p) } });
}

export async function scanImage(input: ImageData | Blob, opts: { many?: boolean; strict?: boolean; fast?: boolean } = {}): Promise<ReadResult[]> {
  prepare();
  const found = await readBarcodes(input, {
    tryHarder: !opts.fast,
    tryInvert: !opts.strict,
    maxNumberOfSymbols: opts.many ? 255 : 1,
    textMode: "Plain",
  });
  return found.filter((r) => r.isValid);
}

/** วาด Scene ลง canvas ตามจำนวนพิกเซลต่อ มม. */
export async function sceneToCanvas(scene: Scene, pxPerMm: number): Promise<HTMLCanvasElement> {
  const w = Math.max(1, Math.round(scene.w * pxPerMm));
  const h = Math.max(1, Math.round(scene.h * pxPerMm));
  const url = URL.createObjectURL(new Blob([sceneToSvg(scene, { width: String(scene.w * pxPerMm), height: String(scene.h * pxPerMm) })], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, fail) => {
      img.onload = () => ok();
      img.onerror = () => fail(new Error("วาดภาพไม่สำเร็จ"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, scene.w * pxPerMm, scene.h * pxPerMm);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function scanScene(scene: Scene, pxPerMm: number, many = false): Promise<ReadResult[]> {
  const c = await sceneToCanvas(scene, pxPerMm);
  return scanImage(c.getContext("2d")!.getImageData(0, 0, c.width, c.height), { many, strict: true });
}

export function downloadBlob(data: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const safeName = (s: string) => s.replace(/[\\/:*?"<>|\x00-\x1f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 60) || "qbargen";
