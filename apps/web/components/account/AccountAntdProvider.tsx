"use client";

import type { ReactNode } from "react";
import { App, ConfigProvider } from "antd";
import { reworthAccountTheme } from "../../lib/antd-theme";

export function AccountAntdProvider({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider theme={reworthAccountTheme}>
      <App>{children}</App>
    </ConfigProvider>
  );
}
