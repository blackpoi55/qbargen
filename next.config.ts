import type { NextConfig } from "next";

// เลขรุ่นของ build นี้ ทำให้แอปที่ติดตั้งไว้รู้ว่ามีรุ่นใหม่ (เก็บใน env เพื่อให้โปรเซสลูกของ build ได้ค่าเดียวกัน)
process.env.QBARGEN_BUILD ??= Date.now().toString(36);

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BUILD: process.env.QBARGEN_BUILD },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
