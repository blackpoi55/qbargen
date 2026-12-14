"use client";

import { Barcode, Printer, ScanLine, Table2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "สร้างเดี่ยว", Icon: Barcode },
  { href: "/batch", label: "สร้างหลายชุด", Icon: Table2 },
  { href: "/print", label: "จัดหน้าและ PDF", Icon: Printer },
  { href: "/scan", label: "ทดสอบสแกน", Icon: ScanLine },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="border-line bg-panel md:sticky md:top-0 md:z-30 md:border-b">
      <div className="mx-auto flex max-w-[88rem] items-center gap-8 px-4 md:px-6">
        <Link href="/" className="hidden py-3.5 text-lg font-semibold tracking-tight md:block">
          QBarGen
        </Link>
        <nav
          aria-label="เมนูหลัก"
          className="border-line bg-panel fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t pb-[env(safe-area-inset-bottom)] md:static md:flex md:gap-1 md:border-0 md:pb-0"
        >
          {TABS.map(({ href, label, Icon }) => {
            const on = path === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-1 px-1 py-2 text-xs md:flex-row md:gap-2 md:border-b-2 md:px-3 md:py-3.5 md:text-[0.95rem] ${
                  on ? "text-brand border-brand font-semibold" : "text-mute hover:text-ink border-transparent"
                }`}
              >
                <Icon aria-hidden className="size-5 md:size-[1.15rem]" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
