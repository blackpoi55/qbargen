import type { Metadata } from "next";
import { Ready } from "@/components/ready";
import { PrintPage } from "./print-page";

export const metadata: Metadata = { title: "จัดหน้าและออก PDF" };

export default function Page() {
  return (
    <Ready>
      <PrintPage />
    </Ready>
  );
}
