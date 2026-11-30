import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { LoginAntdProvider } from "../../components/login/LoginAntdProvider";
import "./login.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${plusJakarta.variable} ${plusJakarta.className}`}>
      <AntdRegistry>
        <LoginAntdProvider>{children}</LoginAntdProvider>
      </AntdRegistry>
    </div>
  );
}
