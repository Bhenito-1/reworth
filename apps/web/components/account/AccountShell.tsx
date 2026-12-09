"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Avatar, Badge, Button, Dropdown, type MenuProps } from "antd";
import {
  BellOutlined,
  BookOutlined,
  CompassOutlined,
  DownOutlined,
  LogoutOutlined,
  MessageOutlined,
  PlusOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  SwapOutlined,
  UserOutlined,
  HeartOutlined,
} from "@ant-design/icons";
import { BrandMark } from "../BrandMark";
import { useUnreadNotificationCount } from "../notifications/NotificationBell";

export function getMemberInitials(displayName?: string | null): string {
  const clean = (displayName ?? "").trim();
  if (!clean) return "RW";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  const word = parts[0];
  if (word.toLowerCase() === "bakare") return "BK";
  return word.slice(0, 2).toUpperCase();
}

const DESKTOP_NAV_LINKS = [
  { href: "/search", label: "Explore" },
  { href: "/selling", label: "My listings" },
  { href: "/orders", label: "Orders" },
  { href: "/#how", label: "How it works" },
  { href: "/communities", label: "Community" },
  { href: "/#impact", label: "Sustainability" },
  { href: "/support", label: "Support" },
];

export type AccountShellProps = {
  displayName?: string | null;
  onOpenSettings: () => void;
  onSignOut: () => void;
  children: ReactNode;
};

export function AccountShell({
  displayName,
  onOpenSettings,
  onSignOut,
  children,
}: AccountShellProps) {
  const unreadNotifications = useUnreadNotificationCount();
  const initials = getMemberInitials(displayName);

  const accountMenuItems: MenuProps["items"] = [
    {
      key: "sell",
      icon: <PlusOutlined />,
      label: <Link href="/sell">Sell an item</Link>,
    },
    {
      key: "wishlist",
      icon: <HeartOutlined />,
      label: <Link href="/wishlist">Wishlist</Link>,
    },
    {
      key: "cart",
      icon: <ShoppingCartOutlined />,
      label: <Link href="/cart">Cart</Link>,
    },
    {
      key: "account",
      icon: <UserOutlined />,
      label: <Link href="/account">Account</Link>,
    },
    { type: "divider" },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      danger: true,
      label: "Sign out",
      onClick: onSignOut,
    },
  ];

  return (
    <>
      {/* Desktop Top Floating Pill Navigation */}
      <header className="rw-account-desktop-header rw-account-desktop-only">
        <div className="rw-account-desktop-pill">
          <Link
            href="/"
            className="flex shrink-0 items-center group"
            aria-label="ReWorth Home"
          >
            <BrandMark
              size={34}
              nameClassName="text-[18px] font-semibold tracking-tight text-[#1a1c1b]"
              priority
            />
          </Link>

          <nav
            className="rw-account-nav-links"
            aria-label="Primary Navigation"
          >
            {DESKTOP_NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rw-account-nav-link"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/chats"
              aria-label="Messages"
              className="rw-account-icon-btn"
            >
              <MessageOutlined style={{ fontSize: 18 }} />
            </Link>

            <Link
              href="/notifications"
              aria-label={
                unreadNotifications > 0
                  ? `Notifications, ${unreadNotifications} unread`
                  : "Notifications"
              }
              className="rw-account-icon-btn"
            >
              <Badge
                count={unreadNotifications}
                size="small"
                color="#9e3d0c"
                offset={[2, -2]}
              >
                <BellOutlined style={{ fontSize: 18, color: "#57423a" }} />
              </Badge>
            </Link>

            <Link href="/sell">
              <Button
                type="primary"
                shape="round"
                icon={<PlusOutlined />}
                style={{
                  height: 38,
                  paddingInline: 16,
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                List Item
              </Button>
            </Link>

            <Dropdown
              menu={{ items: accountMenuItems }}
              trigger={["click"]}
              placement="bottomRight"
            >
              <button
                type="button"
                aria-label="Account menu"
                className="flex cursor-pointer items-center gap-1.5 border-0 bg-transparent pl-1"
              >
                <span className="relative inline-flex">
                  <Avatar
                    size={36}
                    style={{
                      backgroundColor: "#ffdbce",
                      color: "#370e00",
                      border: "2px solid #9e3d0c",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {initials}
                  </Avatar>
                  <span
                    className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white"
                    style={{ backgroundColor: "#9e3d0c" }}
                  />
                </span>
                <DownOutlined style={{ fontSize: 12, color: "#9e3d0c" }} />
              </button>
            </Dropdown>
          </div>
        </div>
      </header>

      {/* Mobile Top Header */}
      <header className="rw-account-mobile-header rw-account-mobile-only">
        <div className="rw-account-mobile-header-inner">
          <Link href="/" className="flex items-center gap-2" aria-label="ReWorth Home">
            <BrandMark size={34} withName={false} priority />
            <div className="flex flex-col">
              <span
                className="text-[18px] font-semibold leading-none tracking-tight"
                style={{ color: "#9e3d0c" }}
              >
                ReWorth
              </span>
              <span
                className="mt-0.5 text-[10px] font-bold tracking-wide"
                style={{ color: "#4f6076" }}
              >
                Account
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1">
            <Link
              href="/notifications"
              aria-label={
                unreadNotifications > 0
                  ? `Notifications, ${unreadNotifications} unread`
                  : "Notifications"
              }
              className="rw-account-icon-btn"
              style={{ width: 44, height: 44 }}
            >
              <Badge
                count={unreadNotifications}
                size="small"
                color="#9e3d0c"
                offset={[2, -2]}
              >
                <BellOutlined style={{ fontSize: 20, color: "#1a1c1b" }} />
              </Badge>
            </Link>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Edit Profile"
              className="rw-account-icon-btn"
              style={{ width: 44, height: 44, color: "#1a1c1b" }}
            >
              <SettingOutlined style={{ fontSize: 20 }} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Page Content */}
      <main className="rw-account-main">
        <div className="rw-account-container">
          <div aria-hidden className="rw-account-glow-top" />
          <div aria-hidden className="rw-account-glow-bottom" />
          {children}
        </div>
      </main>

      {/* Shared Desktop Footer */}
      <footer className="rw-account-footer rw-account-desktop-only">
        <div className="rw-account-footer-inner">
          <div className="flex items-center gap-2.5">
            <BrandMark size={28} withName={false} />
            <span
              className="text-[14px] font-semibold"
              style={{ color: "#1a1c1b" }}
            >
              ReWorth Lagos
            </span>
            <span className="text-[12px]" style={{ color: "#57423a" }}>
              Circular living marketplace
            </span>
          </div>

          <div
            className="flex items-center gap-6 text-[12px] font-semibold"
            style={{ color: "#57423a" }}
          >
            <Link href="/terms" className="hover:text-[#9e3d0c]">
              Safety Guidelines
            </Link>
            <Link href="/pickup" className="hover:text-[#9e3d0c]">
              Meetup Spots
            </Link>
            <Link href="/support" className="hover:text-[#9e3d0c]">
              Support
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="rw-account-mobile-bottom-nav rw-account-mobile-only"
        aria-label="Bottom Navigation"
      >
        <div className="rw-account-mobile-bottom-inner">
          <Link href="/" className="rw-account-bottom-tab">
            <CompassOutlined style={{ fontSize: 20 }} />
            <span className="mt-0.5 text-[10px] font-bold">Discover</span>
          </Link>
          <Link href="/orders" className="rw-account-bottom-tab">
            <SwapOutlined style={{ fontSize: 20 }} />
            <span className="mt-0.5 text-[10px] font-bold">Swaps</span>
          </Link>
          <div className="flex flex-1 items-center justify-center">
            <Link
              href="/sell"
              aria-label="List new item"
              className="rw-account-bottom-fab"
            >
              <PlusOutlined style={{ fontSize: 24 }} />
            </Link>
          </div>
          <Link href="/wishlist" className="rw-account-bottom-tab">
            <BookOutlined style={{ fontSize: 20 }} />
            <span className="mt-0.5 text-[10px] font-bold">Saved</span>
          </Link>
          <Link
            href="/account"
            aria-current="page"
            className="rw-account-bottom-tab"
          >
            <UserOutlined style={{ fontSize: 20 }} />
            <span className="mt-0.5 text-[10px] font-bold">Profile</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
