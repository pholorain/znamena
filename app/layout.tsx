import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope, Oswald } from "next/font/google";
import "./globals.css";
import "./horizon.css";

const display = Cormorant_Garamond({
  subsets: ["cyrillic", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

const sans = Manrope({
  subsets: ["cyrillic", "latin"],
  variable: "--font-sans-app",
});

const card = Oswald({
  subsets: ["cyrillic", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-card",
});

export const metadata: Metadata = {
  title: "Знамёна",
  description: "Карточная дуэль на три ряда. Два знамени, три раунда, одна победа.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#120c09",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${display.variable} ${sans.variable} ${card.variable} dark h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
