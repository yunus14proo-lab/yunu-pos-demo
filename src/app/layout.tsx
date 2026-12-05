import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Yunu POS",
  description: "Yunu POS - kassa va ombor boshqaruv tizimi",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Kassa planshetida tasodifiy zoom bo'lmasligi uchun.
  maximumScale: 1,
  // iPhone'da sahifa ekranning chetigacha chiziladi; pastki menyu esa
  // `env(safe-area-inset-bottom)` bilan "home" chizig'idan yuqorida turadi.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning - next-themes <html> ga klass qo'shadi,
    // shuning uchun server va brauzer belgilari farq qilishi normal.
    <html
      lang="uz"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="bg-muted/40 flex min-h-full flex-col">
        <ThemeProvider>
          {children}
          <Toaster position="top-center" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
