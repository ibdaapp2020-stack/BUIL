import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/layouts/providers";

export const metadata: Metadata = {
  title: "Kammut AI",
  description: "Architectural plan analysis and bill of quantities",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className="h-full">
      <body className="min-h-full bg-kam-bg text-kam-text antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
