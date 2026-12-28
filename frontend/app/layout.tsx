import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./system.css";

// Two fonts work as a team, because Plus Jakarta Sans has no Bulgarian letters. The browser takes each
// letter from the first font that has it: CallNine and digits from Jakarta, Bulgarian from Manrope.
// They sit in our own folder with only the letters we need, so they load fast and nobody asks Google.
const jakarta = localFont({
  src: [
    { path: "../public/fonts/plus-jakarta-sans-500.woff2", weight: "500" },
    { path: "../public/fonts/plus-jakarta-sans-600.woff2", weight: "600" },
    { path: "../public/fonts/plus-jakarta-sans-700.woff2", weight: "700" },
  ],
  variable: "--font-jakarta",
  display: "swap",
  // Without this, Next.js puts Arial right after Jakarta and Manrope never gets its turn.
  adjustFontFallback: false,
});

const manrope = localFont({
  src: "../public/fonts/manrope-cyrillic.woff2",
  weight: "200 800",
  variable: "--font-manrope",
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
    <html lang="bg" className={`${jakarta.variable} ${manrope.variable}`}>
      <body>{children}</body>
    </html>
  );
}
