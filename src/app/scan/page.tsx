import type { Metadata } from "next";
import { Ready } from "@/components/ready";
import { ScanPage } from "./scan-page";

export const metadata: Metadata = { title: "ทดสอบสแกน" };

export default function Page() {
  return (
    <Ready>
      <ScanPage />
    </Ready>
  );
}
