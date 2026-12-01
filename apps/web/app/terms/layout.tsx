import type { ReactNode } from "react";
import "../fonts/plus-jakarta-sans.css";
import "../login/login.css";
import "./terms.css";

export default function TermsLayout({ children }: { children: ReactNode }) {
  return <div className="rw-font-jakarta">{children}</div>;
}
