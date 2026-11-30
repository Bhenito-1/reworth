"use client";

import type { ReactNode } from "react";
import { App, ConfigProvider } from "antd";
import { reworthLoginTheme } from "../../lib/antd-theme";

export function LoginAntdProvider({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider theme={reworthLoginTheme}>
      <App>{children}</App>
    </ConfigProvider>
  );
}
