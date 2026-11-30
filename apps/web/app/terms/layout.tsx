import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import "../login/login.css";
import "./terms.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export default function TermsLayout({ children }: { children: ReactNode }) {
  return <div className={`${plusJakarta.variable} ${plusJakarta.className}`}>{children}</div>;
}
