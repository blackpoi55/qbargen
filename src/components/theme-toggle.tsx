"use client";

import { Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { applyTheme, toggleTheme, useTheme, watchTheme } from "@/lib/theme";
import { IconButton } from "./ui";

export function ThemeToggle() {
  const theme = useTheme();
  const path = usePathname();
  useEffect(() => watchTheme(), []);
  useEffect(() => applyTheme(), [path]); // Next อาจใส่แท็กสีแถบสถานะใหม่ตอนเปลี่ยนหน้า
  return (
    <IconButton label={theme === "dark" ? "เปลี่ยนเป็นโหมดสว่าง" : "เปลี่ยนเป็นโหมดมืด"} onClick={toggleTheme}>
      {/* สลับไอคอนด้วย CSS เพื่อให้ถูกตั้งแต่ก่อน React เริ่มทำงาน */}
      <Moon aria-hidden className="size-5 dark:hidden" />
      <Sun aria-hidden className="hidden size-5 dark:block" />
    </IconButton>
  );
}
