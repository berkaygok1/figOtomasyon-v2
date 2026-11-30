import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "ETSTUR | Creative OS 2.0 — Multi-Engine Tasarım, Görsel & Video Otomasyon Platformu",
  description:
    "TypeScript + Python AI Vision + FFmpeg Render Farm destekli yeni nesil Figma görsel ve video otomasyon stüdyosu.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="tr"
      className={`dark ${jakarta.variable} ${jetbrains.variable}`}
      data-studio-skin="obsidian"
      suppressHydrationWarning
    >
      <body className="font-sans antialiased selection:bg-rose-500/30">{children}</body>
    </html>
  );
}
