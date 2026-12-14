"use client";

import { prepareZXingModule, readBarcodes, type ReadResult } from "zxing-wasm/reader";
import { agree, PHOTO_PASSES, sharpen, type Pass, type PhotoRead } from "./frame";
import { currentDevice, isStandalone } from "./platform";
import { sceneToSvg, type Scene } from "./scene";

let ready = false;
/** เตรียมตัวอ่านไว้ก่อน จะได้ไม่ต้องรอตอนเปิดกล้อง */
export function warmUpScanner() {
  prepare();
  void prepareZXingModule({ fireImmediately: true }).catch(() => {});
}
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

/** อ่านส่วนหนึ่งของวิดีโอหรือรูปด้วยวิธีที่กำหนด */
export async function scanRegion(source: HTMLVideoElement | ImageBitmap, r: { x: number; y: number; w: number; h: number }, pass: Pass, canvas: HTMLCanvasElement): Promise<{ found: ReadResult[]; w: number; h: number }> {
  prepare();
  const k = Math.min(2, pass.size / Math.max(r.w, r.h));
  const w = (canvas.width = Math.max(1, Math.round(r.w * k)));
  const h = (canvas.height = Math.max(1, Math.round(r.h * k)));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, r.x, r.y, r.w, r.h, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  if (pass.sharpen) sharpen(img, pass.sharpen);
  return { found: (await readBarcodes(img, pass.options)).filter((f) => f.isValid), w, h };
}

/** อ่านรูปถ่ายหลายวิธีจนทุกโค้ดในรูปได้ผลที่ยืนยันแล้ว unsure คือจำนวนจุดที่อ่านได้ไม่ตรงกัน */
export async function scanPhoto(file: Blob): Promise<{ sure: PhotoRead[]; unsure: number }> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const reads: PhotoRead[] = [];
    let result = agree(reads);
    for (const [pass, p] of PHOTO_PASSES.entries()) {
      const { found, w, h } = await scanRegion(bitmap, { x: 0, y: 0, w: bitmap.width, h: bitmap.height }, p, canvas);
      for (const { text, format, position: c } of found) {
        reads.push({ text, format, pass, x: (c.topLeft.x + c.topRight.x + c.bottomRight.x + c.bottomLeft.x) / 4 / w, y: (c.topLeft.y + c.topRight.y + c.bottomRight.y + c.bottomLeft.y) / 4 / h });
      }
      result = agree(reads);
      if (result.sure.length && !result.unsure) break;
    }
    return result;
  } finally {
    bitmap.close();
  }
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

/**
 * ส่งไฟล์ให้ผู้ใช้ แอปที่ติดตั้งบน iPhone/iPad ไม่มีหน้าจอดาวน์โหลดของ Safari จึงเปิดแผ่นแชร์แทน
 * (บันทึกลงไฟล์ พิมพ์ หรือส่งต่อ) ใส่ share เพื่อบังคับใช้แผ่นแชร์บน iOS
 */
export async function downloadBlob(data: BlobPart, type: string, name: string, share = isStandalone()) {
  if (share && currentDevice().os === "ios") {
    const files = [new File([data], name, { type })];
    if (navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        // สร้างไฟล์นานจน iOS ไม่ถือว่ามาจากการกดปุ่มแล้ว ใช้วิธีปกติแทน
      }
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const safeName = (s: string) => s.replace(/[\\/:*?"<>|\x00-\x1f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 60) || "qbargen";
