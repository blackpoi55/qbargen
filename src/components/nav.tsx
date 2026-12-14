"use client";

import { Barcode, Download, Printer, ScanLine, Table2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./theme-toggle";

const TABS = [
  { href: "/", label: "สร้างเดี่ยว", Icon: Barcode },
  { href: "/batch", label: "สร้างหลายชุด", Icon: Table2 },
  { href: "/print", label: "จัดหน้าและ PDF", Icon: Printer },
  { href: "/scan", label: "ทดสอบสแกน", Icon: ScanLine },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="border-line bg-panel border-b md:sticky md:top-0 md:z-30">
      <div className="mx-auto flex max-w-[88rem] items-center gap-8 px-4 md:px-6">
        <Link href="/" className="py-2.5 text-lg font-semibold tracking-tight md:py-3.5">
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
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <Link
            href="/install"
            aria-current={path === "/install" ? "page" : undefined}
            className="text-brand hover:bg-brand-soft aria-[current]:bg-brand-soft standalone:hidden flex min-h-10 items-center gap-2 rounded-md px-3 text-[0.95rem] font-medium whitespace-nowrap"
          >
            <Download aria-hidden className="size-5" /> ติดตั้งแอป
          </Link>
        </div>
      </div>
    </header>
  );
}
