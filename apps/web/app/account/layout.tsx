import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { AccountAntdProvider } from "../../components/account/AccountAntdProvider";
import "../fonts/plus-jakarta-sans.css";
import "./account.css";

export const metadata: Metadata = {
  title: "Account & Profile",
  description:
    "Manage your ReWorth profile, verification, payouts, and circular workspace.",
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="rw-font-jakarta rw-account-root">
      <AntdRegistry>
        <AccountAntdProvider>{children}</AccountAntdProvider>
      </AntdRegistry>
    </div>
  );
}
