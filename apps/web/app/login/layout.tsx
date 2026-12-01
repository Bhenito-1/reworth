import type { Metadata } from "next";
import type { ReactNode } from "react";
import { previewMetadata } from "../../lib/seo";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { LoginAntdProvider } from "../../components/login/LoginAntdProvider";
import "../fonts/plus-jakarta-sans.css";
import "./login.css";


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
    <div className="rw-font-jakarta">
      <AntdRegistry>
        <LoginAntdProvider>{children}</LoginAntdProvider>
      </AntdRegistry>
    </div>
  );
}
