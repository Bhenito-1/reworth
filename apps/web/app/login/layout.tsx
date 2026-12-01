import type { Metadata } from "next";
import type { ReactNode } from "react";
import { previewMetadata } from "../../lib/seo";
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

const loginDescription =
  "Sign in or join ReWorth in seconds — buy, sell, swap and gift preloved items safely across Lagos.";

export const metadata: Metadata = {
  title: "Sign in or join",
  description: loginDescription,
  ...previewMetadata({
    title: "Join ReWorth — Lagos, your unused things are worth something.",
    description: loginDescription,
    path: "/login",
  }),
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${plusJakarta.variable} ${plusJakarta.className}`}>
      <AntdRegistry>
        <LoginAntdProvider>{children}</LoginAntdProvider>
      </AntdRegistry>
    </div>
  );
}
