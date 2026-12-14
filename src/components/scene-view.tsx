"use client";

import { useMemo, type CSSProperties } from "react";
import { sceneToSvg, type Scene } from "@/lib/scene";

/** ข้อความทุกส่วนถูก escape ใน sceneToSvg แล้ว */
export function SceneView({ scene, label, className, style }: { scene: Scene; label: string; className?: string; style?: CSSProperties }) {
  const html = useMemo(() => sceneToSvg(scene, { width: "100%", height: "100%" }), [scene]);
  return (
    <div role="img" aria-label={label} className={className} style={{ aspectRatio: `${scene.w} / ${scene.h}`, ...style }}
      dangerouslySetInnerHTML={{ __html: html }} />
  );
}
