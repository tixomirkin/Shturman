import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { AuthProvider } from "@/components/auth/auth-provider";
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
  title: "Shturman (Штурман)",
  description:
    "Shturman — LMS-платформа с интеграцией ИИ и автоматизацией процессов обучения.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AuthProvider>
          <div className="relative min-h-screen">
            <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top,_color-mix(in_oklab,var(--primary)_26%,transparent)_0,_transparent_48%),radial-gradient(circle_at_bottom_right,_color-mix(in_oklab,var(--accent)_34%,transparent)_0,_transparent_44%)]" />
            {children}
          </div>
          <Toaster richColors />
        </AuthProvider>
      </body>
    </html>
  );
}
