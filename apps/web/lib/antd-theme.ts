import type { ThemeConfig } from "antd";

/** Circular-living tokens from the login design system, mapped onto Ant Design 6. */
export const reworthLoginTheme: ThemeConfig = {
  token: {
    colorPrimary: "#9e3d0c",
    colorPrimaryHover: "#bf5424",
    colorPrimaryActive: "#7f2b00",
    colorInfo: "#4f6076",
    colorSuccess: "#8b4c11",
    colorWarning: "#a96428",
    colorError: "#ba1a1a",
    colorBgBase: "#f9f9f7",
    colorBgContainer: "#ffffff",
    colorBgLayout: "#f9f9f7",
    colorBgElevated: "#ffffff",
    colorText: "#1a1c1b",
    colorTextSecondary: "#57423a",
    colorTextTertiary: "#8a7269",
    colorBorder: "#dec0b6",
    colorBorderSecondary: "rgba(25, 42, 62, 0.08)",
    colorLink: "#9e3d0c",
    colorLinkHover: "#bf5424",
    borderRadius: 16,
    borderRadiusLG: 24,
    borderRadiusSM: 12,
    fontFamily:
      "var(--font-plus-jakarta), 'Plus Jakarta Sans', system-ui, sans-serif",
    fontSize: 14,
    lineHeight: 1.55,
    controlHeight: 44,
    controlHeightLG: 48,
    boxShadow:
      "0 2px 4px rgba(25, 42, 62, 0.04), 0 16px 32px rgba(25, 42, 62, 0.06)",
    boxShadowSecondary:
      "0 2px 4px rgba(25, 42, 62, 0.04), 0 16px 32px rgba(25, 42, 62, 0.06)",
  },
  components: {
    Button: {
      // Conversion buttons use the brand terracotta from the mobile mock.
      colorPrimary: "#e06d3b",
      colorPrimaryHover: "#c95d2f",
      colorPrimaryActive: "#bf5424",
      borderRadius: 999,
      controlHeightLG: 56,
      contentFontSizeLG: 18,
      fontWeight: 700,
      primaryShadow: "0 8px 20px rgba(224, 109, 59, 0.35)",
    },
    Input: {
      borderRadius: 999,
      controlHeightLG: 48,
      paddingInlineLG: 20,
      activeBorderColor: "#e06d3b",
      hoverBorderColor: "#bf5424",
      activeShadow: "0 0 0 2px rgba(224, 109, 59, 0.18)",
      activeBg: "#ffffff",
      // Filled variant: soft #f4f4f2 well that turns white on focus.
      colorFillTertiary: "#f4f4f2",
      colorFillSecondary: "#eeeeec",
    },
    Segmented: {
      itemSelectedBg: "#1a1c1b",
      itemSelectedColor: "#ffffff",
      itemHoverColor: "#1a1c1b",
      trackBg: "#e8e8e6",
      trackPadding: 4,
      borderRadius: 999,
      borderRadiusLG: 999,
      itemColor: "#57423a",
    },
    Card: {
      borderRadiusLG: 28,
      paddingLG: 32,
    },
    Form: {
      labelFontSize: 12,
      labelColor: "#1a1c1b",
      itemMarginBottom: 16,
    },
    Alert: {
      borderRadiusLG: 999,
    },
  },
};
