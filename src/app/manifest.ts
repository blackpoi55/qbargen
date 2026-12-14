import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "QBarGen สร้างบาร์โค้ดและป้ายยา",
    short_name: "QBarGen",
    description: "สร้างบาร์โค้ดและ QR Code ทำป้ายยาหลายรายการ ออก PDF และทดสอบสแกนด้วยกล้อง",
    lang: "th",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f2f5f4",
    theme_color: "#ffffff",
    categories: ["productivity", "medical", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // กดไอคอนแอปค้าง (มือถือ) หรือคลิกขวา (คอม)
    shortcuts: [
      { name: "สร้างหลายชุด", url: "/batch" },
      { name: "จัดหน้าและ PDF", url: "/print" },
      { name: "ทดสอบสแกน", url: "/scan" },
    ],
    screenshots: [
      { src: "/icons/screen-wide.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "สร้างบาร์โค้ดและ QR Code" },
      { src: "/icons/screen-narrow.png", sizes: "1080x1920", type: "image/png", form_factor: "narrow", label: "สร้างบาร์โค้ดบนมือถือ" },
    ],
  };
}
