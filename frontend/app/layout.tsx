import type { ReactNode } from "react";
import "./style.css";

export const metadata = {
  title: "CallNine · Dental clinic",
  icons: { icon: "/mark.svg" },
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
