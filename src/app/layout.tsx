import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Nav } from "@/components/nav";
import { Pwa } from "@/components/pwa";
import { Toaster } from "@/components/ui";
import { CAPTURE_PROMPT } from "@/lib/install-script";
import { SET_THEME } from "@/lib/theme-script";
import "./globals.css";

const plex = localFont({
  variable: "--font-plex",
  display: "swap",
  src: [
    { path: "./fonts/400Regular.ttf", weight: "400" },
    { path: "./fonts/500Medium.ttf", weight: "500" },
    { path: "./fonts/600SemiBold.ttf", weight: "600" },
  ],
});

export const metadata: Metadata = {
  title: { default: "QBarGen: สร้างบาร์โค้ดและป้ายยา", template: "%s | QBarGen" },
  description: "สร้างบาร์โค้ดและ QR Code ทำป้ายยาหลายรายการ ออก PDF และทดสอบสแกนด้วยกล้อง",
  appleWebApp: { capable: true, title: "QBarGen", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" suppressHydrationWarning className={`${plex.variable} antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${SET_THEME};${CAPTURE_PROMPT}` }} />
      </head>
      <body className="min-h-dvh pb-20 md:pb-0">
        <Nav />
        <main className="mx-auto max-w-[88rem] px-4 py-5 md:px-6 md:py-7">{children}</main>
        <Toaster />
        <Pwa />
      </body>
    </html>
  );
}
