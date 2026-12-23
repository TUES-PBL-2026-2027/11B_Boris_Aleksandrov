import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./system.css";

// Self-hosted because next/font/google only ships Plus Jakarta Sans as
// cyrillic-ext, which lacks basic Cyrillic (U+0400-045F). These files are the
// Google Fonts build cut to Latin, Latin-1/Extended-A, Cyrillic and punctuation.
const jakarta = localFont({
  src: [
    { path: "../public/fonts/plus-jakarta-sans-500.woff2", weight: "500" },
    { path: "../public/fonts/plus-jakarta-sans-600.woff2", weight: "600" },
    { path: "../public/fonts/plus-jakarta-sans-700.woff2", weight: "700" },
  ],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CallNine • Гласов асистент за дентални клиники",
  description: "CallNine приема обаждания на български и записва часове в календара на клиниката.",
};

export const viewport: Viewport = {
  themeColor: "#fbfbfd",
};

// The frame around every page: language, font and colours.
export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="bg" className={jakarta.variable}>
      <body>{children}</body>
    </html>
  );
}
