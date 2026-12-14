import { EllipsisVertical, Ellipsis, Menu, MonitorDown, Share, SquarePlus } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";

/** ภาพจำลองหน้าจอ ขอบเหลืองคือจุดที่ต้องกด ตัวหนังสือในขั้นตอนบอกครบแล้วจึงซ่อนจากโปรแกรมอ่านจอ */
const HIT = "bg-[#ffd166] text-[#14201d] ring-4 ring-[#ffd166]/45";

function Frame({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden className="bg-canvas flex h-44 flex-col justify-center overflow-hidden rounded-md px-4 text-sm select-none">
      {children}
    </div>
  );
}

export const AppIcon = ({ size = 40, className }: { size?: number; className?: string }) => (
  <Image src="/icons/icon-192.png" alt="" width={size} height={size} unoptimized className={className} />
);

const MENU_ICON = { dots: EllipsisVertical, more: Ellipsis, burger: Menu, share: Share, install: MonitorDown };
export type BarIcon = keyof typeof MENU_ICON;

/** แถบที่อยู่เว็บ โดยไอคอนที่ต้องกดอยู่ขวาสุด */
export function Bar({ host, icon, inside }: { host: string; icon: BarIcon; inside?: boolean }) {
  const Icon = MENU_ICON[icon];
  const button = <span className={cx("grid size-8 shrink-0 place-items-center rounded-full", HIT)}><Icon className="size-5" /></span>;
  return (
    <Frame>
      <div className="bg-panel border-line flex items-center gap-3 rounded-lg border p-2.5 shadow-sm">
        <span className="bg-canvas flex h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-full pr-1 pl-4">
          <span className="truncate">{host}</span>
          {inside && button}
        </span>
        {!inside && button}
      </div>
    </Frame>
  );
}

/** เมนูหรือแผ่นแชร์ รายการที่ต้องกดอยู่ระหว่างรายการอื่น */
export function MenuList({ label, plus }: { label: string; plus?: boolean }) {
  const ghost = (w: string) => <span className="flex h-9 items-center px-3"><span className={cx("bg-line h-2.5 rounded-full", w)} /></span>;
  return (
    <Frame>
      <div className="bg-panel border-line mx-auto w-full max-w-64 rounded-lg border py-1.5 shadow-sm">
        {ghost("w-24")}
        <span className={cx("mx-2 flex min-h-9 items-center justify-between gap-2 rounded-md px-2 py-1 font-medium", HIT)}>
          {label}
          {plus && <SquarePlus className="size-5 shrink-0" />}
        </span>
        {ghost("w-32")}
      </div>
    </Frame>
  );
}

export function Confirm({ label }: { label: string }) {
  return (
    <Frame>
      <div className="bg-panel border-line mx-auto w-full max-w-64 rounded-lg border p-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <AppIcon />
          <span className="font-medium">QBarGen</span>
        </div>
        <div className="mt-3.5 flex items-center justify-end gap-5">
          <span className="bg-line h-2.5 w-12 rounded-full" />
          <span className={cx("rounded-md px-3 py-1.5 font-medium", HIT)}>{label}</span>
        </div>
      </div>
    </Frame>
  );
}
