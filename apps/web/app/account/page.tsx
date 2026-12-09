"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  App as AntdApp,
  Avatar,
  Button,
  Card,
  Result,
  Segmented,
  Skeleton,
  Tag,
} from "antd";
import {
  ArrowRightOutlined,
  BankOutlined,
  CarOutlined,
  CrownOutlined,
  DollarCircleOutlined,
  EditOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  IdcardOutlined,
  InboxOutlined,
  LaptopOutlined,
  LineChartOutlined,
  SafetyCertificateFilled,
  SafetyCertificateOutlined,
  SafetyOutlined,
  ScanOutlined,
  ShopOutlined,
  StarFilled,
  StarOutlined,
  TeamOutlined,
  UsergroupAddOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { formatNgn } from "@reworth/shared";
import { apiFetch, ApiError } from "../../lib/api";
import {
  forceLandingRedirect,
  getAccessToken,
  getRefreshToken,
  signOutAndGoLanding,
} from "../../lib/auth";
import {
  areaChoices,
  FALLBACK_AREAS,
  type AreaChoice,
} from "../../lib/areas";
import {
  FALLBACK_BANKS,
  getPayoutSetup,
  listPayoutBanks,
  payoutDisplayName,
  type PayoutAccountView,
  type PayoutBank,
} from "../../lib/payout";
import { getRegion, listRegions, type RegionCity } from "../../lib/region";
import {
  isCancelledOrder,
  isDeliveredOrder,
  isSwapOrder,
  listOrders,
} from "../../lib/orders";
import { getPublicProfile, type PublicProfile } from "../../lib/trust";
import { getSellerWallet, type SellerWallet } from "../../lib/wallet";
import type { DeviceRow, MeResponse } from "../../lib/types";
import {
  AccountShell,
  getMemberInitials,
} from "../../components/account/AccountShell";
import {
  AccountDeleteModal,
  BankDetailsModal,
  DeliveryAddressModal,
  EditProfileModal,
  VerificationModal,
} from "../../components/account/AccountModals";

type ToolGroup = "ai" | "commerce" | "community";
type FilterValue = "all" | ToolGroup;

type WorkspaceTool = {
  href: string;
  label: string;
  description: string;
  group: ToolGroup;
  icon: ReactNode;
  tone: "primary" | "secondary" | "tertiary";
  badge?: string;
  comingSoon?: boolean;
};

function toneStyles(tone: WorkspaceTool["tone"]) {
  if (tone === "primary") {
    return { backgroundColor: "#ffdbce", color: "#9e3d0c" };
  }
  if (tone === "secondary") {
    return { backgroundColor: "#d0e1fc", color: "#4f6076" };
  }
  return { backgroundColor: "#ffdcc4", color: "#8b4c11" };
}

function formatCompactNgn(amountKobo: number): string {
  const naira = amountKobo / 100;
  if (naira >= 1000) {
    const k = naira / 1000;
    const formatted = Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1);
    return `₦${formatted}k`;
  }
  return formatNgn({ amountKobo });
}

export default function AccountPage() {
  const router = useRouter();
  const { message } = AntdApp.useApp();

  const [me, setMe] = useState<MeResponse | null>(null);
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [wallet, setWallet] = useState<SellerWallet | null>(null);
  const [swapsCount, setSwapsCount] = useState(0);
  const [activeOrdersCount, setActiveOrdersCount] = useState(0);

  const [displayName, setDisplayName] = useState("");
  const [community, setCommunity] = useState("");
  const [cities, setCities] = useState<RegionCity[]>([]);
  const [city, setCity] = useState("");
  const [areas, setAreas] = useState<AreaChoice[]>([]);

  const [payout, setPayout] = useState<PayoutAccountView | null>(null);
  const [payoutBanks, setPayoutBanks] = useState<PayoutBank[]>([
    ...FALLBACK_BANKS,
  ]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toolFilter, setToolFilter] = useState<FilterValue>("all");

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const load = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      router.replace("/");
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [profile, deviceRes, regions, payoutSetup, banks, walletRes, ordersRes] =
        await Promise.all([
          apiFetch<MeResponse>("/me", { token }),
          apiFetch<{ devices: DeviceRow[] }>("/me/devices", { token }),
          listRegions().catch(() => [] as RegionCity[]),
          getPayoutSetup(token).catch(() => ({ account: null })),
          listPayoutBanks(token).catch(() => [...FALLBACK_BANKS]),
          getSellerWallet(token).catch(() => null),
          listOrders(token).catch(() => []),
        ]);

      setMe(profile);
      setPayout(payoutSetup.account);
      setPayoutBanks([...banks].sort((a, b) => a.name.localeCompare(b.name)));
      setDisplayName(profile.profile?.displayName ?? "");
      const pref = profile.profile?.preferredCommunity?.trim() ?? "";
      setCommunity(pref);
      setDevices(deviceRes.devices.slice(0, 1));
      setCities(regions);
      setWallet(walletRes);

      const nonCancelledOrders = ordersRes.filter((o) => !isCancelledOrder(o));
      const swaps = nonCancelledOrders.filter((o) => isSwapOrder(o)).length;
      const active = nonCancelledOrders.filter((o) => !isDeliveredOrder(o)).length;
      setSwapsCount(swaps);
      setActiveOrdersCount(active);

      const pub = await getPublicProfile(profile.id, token).catch(() => null);
      setPublicProfile(pub);

      let matched = "";
      for (const region of regions) {
        const detail = await getRegion(region.key).catch(() => null);
        const source =
          detail?.areas && detail.areas.length > 0
            ? detail.areas
            : (FALLBACK_AREAS[region.key] ?? []);
        if (
          pref &&
          areaChoices(region.key, source).some((area) => area.value === pref)
        ) {
          matched = region.key;
          break;
        }
      }
      setCity(matched || regions[0]?.key || "lagos");
      if (regions.length > 0 && pref && !matched) setCommunity("");
    } catch (err) {
      setLoadError(
        err instanceof ApiError ? err.message : "Could not load account.",
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!city) {
      setAreas([]);
      return;
    }
    let cancelled = false;
    void getRegion(city)
      .then((detail) => {
        if (cancelled) return;
        const source =
          detail?.areas && detail.areas.length > 0
            ? detail.areas
            : (FALLBACK_AREAS[city] ?? []);
        setAreas(areaChoices(city, source));
      })
      .catch(() => {
        if (!cancelled) setAreas(areaChoices(city, FALLBACK_AREAS[city] ?? []));
      });
    return () => {
      cancelled = true;
    };
  }, [city]);

  function signOut() {
    setBusyAction("logout");
    signOutAndGoLanding({ refreshToken: getRefreshToken() });
  }

  async function confirmDeleteAccount() {
    const token = getAccessToken();
    if (!token) return;
    setBusyAction("delete");
    try {
      await apiFetch("/me/delete-request", { method: "POST", token });
      setDeleteModalOpen(false);
      forceLandingRedirect();
    } catch (err) {
      message.error(
        err instanceof ApiError ? err.message : "Could not delete account.",
      );
      setBusyAction(null);
    }
  }

  const walletBalanceKobo = wallet
    ? wallet.escrowKobo + wallet.sendingKobo
    : 0;
  const walletFormatted = formatNgn({ amountKobo: walletBalanceKobo });

  const allTools: WorkspaceTool[] = useMemo(() => {
    const tools: WorkspaceTool[] = [
      {
        href: "/ask",
        label: "Ask ReWorth",
        description:
          "AI assistant for swap ideas, pricing, and Lagos meetup spots.",
        group: "ai",
        icon: <StarOutlined style={{ fontSize: 19 }} />,
        tone: "primary",
        comingSoon: true,
      },
      {
        href: "/worth",
        label: "Worth",
        description: "Check fair Naira resale and swap value before listing.",
        group: "ai",
        icon: <DollarCircleOutlined style={{ fontSize: 19 }} />,
        tone: "tertiary",
        comingSoon: true,
      },
      {
        href: "/consign",
        label: "Consign",
        description:
          "Let vetted curators price, photograph, and sell for you.",
        group: "commerce",
        icon: <InboxOutlined style={{ fontSize: 19 }} />,
        tone: "secondary",
        comingSoon: true,
      },
      {
        href: "/account/communities",
        label: "Communities",
        description: "Join Surulere, Yaba, and Lekki neighborhood circles.",
        group: "community",
        icon: <TeamOutlined style={{ fontSize: 19 }} />,
        tone: "primary",
      },
      {
        href: "/sell/analytics",
        label: "Seller analytics",
        description:
          "Track listing views, watchlist saves, and offer velocity.",
        group: "commerce",
        icon: <LineChartOutlined style={{ fontSize: 19 }} />,
        tone: "secondary",
        comingSoon: true,
      },
      {
        href: "/selling/wallet",
        label: "Wallet",
        description: "Manage escrow payouts and instant Naira withdrawals.",
        group: "commerce",
        icon: <WalletOutlined style={{ fontSize: 19 }} />,
        tone: "tertiary",
        badge: walletBalanceKobo > 0 ? walletFormatted : undefined,
      },
      {
        href: "/pro",
        label: "Pro seller",
        description:
          "Unlock bulk listing tools and priority search placement.",
        group: "commerce",
        icon: <CrownOutlined style={{ fontSize: 19 }} />,
        tone: "primary",
        comingSoon: true,
      },
      {
        href: "/corporate",
        label: "Corporate",
        description: "Circulate surplus office tech and studio furniture.",
        group: "community",
        icon: <ShopOutlined style={{ fontSize: 19 }} />,
        tone: "secondary",
        comingSoon: true,
      },
      {
        href: "/partner",
        label: "Partner",
        description: "Host verified peer-to-peer cafe meetup spots in Lagos.",
        group: "community",
        icon: <SafetyOutlined style={{ fontSize: 19 }} />,
        tone: "tertiary",
        comingSoon: true,
      },
      {
        href: "/referrals",
        label: "Referrals",
        description: "Invite friends in Lagos to build trusted swap circles.",
        group: "community",
        icon: <UsergroupAddOutlined style={{ fontSize: 19 }} />,
        tone: "primary",
      },
      {
        href: "/orders",
        label: "Orders",
        description: "Track upcoming meetups, milestones, and deliveries.",
        group: "commerce",
        icon: <FileTextOutlined style={{ fontSize: 19 }} />,
        tone: "secondary",
        badge:
          activeOrdersCount > 0 ? `${activeOrdersCount} Active` : undefined,
      },
      {
        href: "/room-scan",
        label: "Room scan",
        description: "Scan a shelf or studio to auto-draft item listings.",
        group: "ai",
        icon: <ScanOutlined style={{ fontSize: 19 }} />,
        tone: "tertiary",
        comingSoon: true,
      },
    ];

    if (me?.isDeliveryDriver) {
      tools.unshift({
        href: "/driver",
        label: "Driver runs",
        description: "View assigned pickups and delivery milestones.",
        group: "commerce",
        icon: <CarOutlined style={{ fontSize: 19 }} />,
        tone: "primary",
      });
    }

    return tools;
  }, [activeOrdersCount, me?.isDeliveryDriver, walletBalanceKobo, walletFormatted]);

  const filteredTools = useMemo(() => {
    if (toolFilter === "all") return allTools;
    return allTools.filter((tool) => tool.group === toolFilter);
  }, [allTools, toolFilter]);

  const heroName = me?.profile?.displayName ?? "Member";
  const initials = getMemberInitials(heroName);
  const stateLabel =
    cities.find((c) => c.key === city)?.displayName || "Lagos";
  const areaLabel = me?.profile?.preferredCommunity?.trim() || "";
  const locationText = areaLabel ? `${areaLabel}, ${stateLabel}` : stateLabel;

  const verificationLabel = me?.verificationLevels.L3_IDENTITY
    ? "L3 Identity Verified"
    : me?.verificationLevels.L2_EMAIL
      ? "L2 Email Verified"
      : me?.verificationLevels.L1_PHONE
        ? "L1 Phone Verified"
        : "Verification Pending";

  const shortVerificationLabel = me?.verificationLevels.L3_IDENTITY
    ? "L3 ✓"
    : me?.verificationLevels.L2_EMAIL
      ? "L2 ✓"
      : me?.verificationLevels.L1_PHONE
        ? "L1 ✓"
        : "Verify";

  const verificationSummary = me?.verificationLevels.L3_IDENTITY
    ? "L3 Identity Verified ✓"
    : `${me?.verificationLevels.L2_EMAIL ? "L2 Email ✓" : me?.verificationLevels.L1_PHONE ? "L1 Phone ✓" : "Unverified"} • L3 NIN pending`;

  const addressSummary = me?.deliveryAddress
    ? `${me.deliveryAddress.line1}, ${me.deliveryAddress.community}`
    : "Not set (Meetup-first active)";

  const ratingLabel =
    publicProfile?.avgRating != null && publicProfile.reviewCount > 0
      ? `${publicProfile.avgRating.toFixed(1)} (${publicProfile.successfulTransactions || publicProfile.reviewCount} meetups)`
      : "New member";

  return (
    <AccountShell
      displayName={me?.profile?.displayName}
      onOpenSettings={() => {
        if (me) setProfileModalOpen(true);
      }}
      onSignOut={signOut}
    >
      {loading ? (
        <div
          className="flex flex-col gap-6"
          aria-busy="true"
          aria-label="Loading account"
        >
          <Card className="rw-account-surface-card">
            <Skeleton avatar={{ size: 72 }} active paragraph={{ rows: 2 }} />
          </Card>
          <div className="rw-account-split">
            <Card className="rw-account-surface-card rw-account-split-workspace">
              <Skeleton active paragraph={{ rows: 6 }} />
            </Card>
            <Card className="rw-account-surface-card rw-account-split-payouts">
              <Skeleton active paragraph={{ rows: 4 }} />
            </Card>
          </div>
        </div>
      ) : loadError ? (
        <Card className="rw-account-surface-card">
          <Result
            status="warning"
            title="Couldn’t load account"
            subTitle={loadError}
            extra={
              <Button type="primary" onClick={() => void load()}>
                Retry
              </Button>
            }
          />
        </Card>
      ) : me ? (
        <>
          {/* 1. Member Identity Hero Card */}
          <Card
            className="rw-account-surface-card relative z-10"
            styles={{ body: { padding: 0 } }}
          >
            {/* Desktop Hero */}
            <div className="rw-account-desktop-only p-7 xl:p-8">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="flex items-center gap-5">
                  <div className="relative shrink-0">
                    <Avatar
                      size={80}
                      style={{
                        backgroundColor: "#ffdbce",
                        color: "#370e00",
                        fontSize: 24,
                        fontWeight: 700,
                      }}
                    >
                      {initials}
                    </Avatar>
                    <span
                      title={verificationLabel}
                      className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-sm"
                      style={{ backgroundColor: "#9e3d0c", color: "#ffffff" }}
                    >
                      <SafetyCertificateFilled style={{ fontSize: 13 }} />
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Tag
                        bordered={false}
                        style={{
                          margin: 0,
                          borderRadius: 999,
                          backgroundColor: "#d0e1fc",
                          color: "#53647a",
                          fontSize: 10,
                          fontWeight: 700,
                          textTransform: "uppercase",
                          letterSpacing: "0.06em",
                          padding: "1px 10px",
                        }}
                      >
                        Account
                      </Tag>
                      <Tag
                        bordered={false}
                        icon={<SafetyCertificateOutlined />}
                        style={{
                          margin: 0,
                          borderRadius: 999,
                          backgroundColor: "#ffdcc4",
                          color: "#2f1400",
                          fontSize: 10,
                          fontWeight: 700,
                          padding: "1px 10px",
                        }}
                      >
                        {verificationLabel}
                      </Tag>
                      {me.memberReference ? (
                        <Tag
                          bordered={false}
                          style={{
                            margin: 0,
                            borderRadius: 999,
                            backgroundColor: "#eeeeec",
                            color: "#57423a",
                            fontSize: 10,
                            fontWeight: 700,
                            fontFamily: "var(--font-geist-mono), monospace",
                            padding: "1px 10px",
                          }}
                        >
                          {me.memberReference.toLowerCase()}
                        </Tag>
                      ) : null}
                    </div>

                    <h1 className="m-0 text-[36px] font-bold leading-[44px] tracking-tight text-[#1a1c1b]">
                      {heroName}
                    </h1>

                    <div className="flex flex-wrap items-center gap-3 text-[14px] text-[#57423a]">
                      <span className="inline-flex items-center gap-1">
                        <EnvironmentOutlined style={{ color: "#9e3d0c" }} />
                        <span>{locationText}</span>
                      </span>
                      <span style={{ color: "#dec0b6" }}>•</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <StarFilled style={{ color: "#8b4c11" }} />
                        <span>{ratingLabel}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Circular Metrics + Edit Profile CTA */}
                <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                  <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#f4f4f2] p-2">
                    <div className="px-5 py-1 text-center">
                      <div className="text-[18px] font-semibold leading-[26px] tabular-nums text-[#1a1c1b]">
                        {swapsCount}
                      </div>
                      <div className="text-[10px] font-bold text-[#57423a]">
                        Swaps
                      </div>
                    </div>
                    <div
                      className="px-5 py-1 text-center"
                      style={{
                        borderLeft: "1px solid rgba(222, 192, 182, 0.35)",
                      }}
                    >
                      <div className="text-[18px] font-semibold leading-[26px] tabular-nums text-[#9e3d0c]">
                        {walletFormatted}
                      </div>
                      <div className="text-[10px] font-bold text-[#57423a]">
                        Wallet
                      </div>
                    </div>
                  </div>

                  <Button
                    shape="round"
                    size="large"
                    icon={<EditOutlined />}
                    onClick={() => setProfileModalOpen(true)}
                    style={{
                      backgroundColor: "#eeeeec",
                      borderColor: "transparent",
                      color: "#1a1c1b",
                      fontWeight: 600,
                      height: 44,
                      paddingInline: 20,
                    }}
                  >
                    Edit Profile
                  </Button>
                </div>
              </div>
            </div>

            {/* Mobile Hero */}
            <div className="rw-account-mobile-only p-4">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="relative shrink-0">
                      <Avatar
                        size={64}
                        style={{
                          backgroundColor: "#ffdbce",
                          color: "#370e00",
                          fontSize: 22,
                          fontWeight: 700,
                        }}
                      >
                        {initials}
                      </Avatar>
                      <span
                        className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white"
                        style={{
                          backgroundColor: "#9e3d0c",
                          color: "#ffffff",
                        }}
                      >
                        <SafetyCertificateFilled style={{ fontSize: 11 }} />
                      </span>
                    </div>

                    <div className="flex min-w-0 flex-col">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h1 className="m-0 truncate text-[26px] font-bold leading-[32px] tracking-tight text-[#1a1c1b]">
                          {heroName}
                        </h1>
                        <Tag
                          bordered={false}
                          style={{
                            margin: 0,
                            borderRadius: 999,
                            backgroundColor: "#ffdcc4",
                            color: "#2f1400",
                            fontSize: 10,
                            fontWeight: 700,
                            padding: "0 8px",
                          }}
                        >
                          {shortVerificationLabel}
                        </Tag>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[12px] text-[#57423a]">
                        <EnvironmentOutlined style={{ color: "#9e3d0c" }} />
                        <span className="truncate">{locationText}</span>
                      </div>
                      {me.memberReference ? (
                        <span className="mt-0.5 truncate font-mono text-[10px] font-bold lowercase text-[#57423a]">
                          {me.memberReference}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <Button
                    shape="round"
                    size="small"
                    onClick={() => setProfileModalOpen(true)}
                    style={{
                      backgroundColor: "#eeeeec",
                      borderColor: "transparent",
                      color: "#1a1c1b",
                      fontWeight: 600,
                      paddingInline: 14,
                    }}
                  >
                    Edit
                  </Button>
                </div>

                {/* Mobile Compact Circular Stats */}
                <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#f4f4f2] p-2 text-center">
                  <div>
                    <div className="text-[18px] font-semibold tabular-nums text-[#1a1c1b]">
                      {swapsCount}
                    </div>
                    <div className="text-[10px] font-bold text-[#57423a]">
                      Swaps
                    </div>
                  </div>
                  <div
                    style={{
                      borderLeft: "1px solid rgba(222, 192, 182, 0.35)",
                    }}
                  >
                    <div className="text-[18px] font-semibold tabular-nums text-[#9e3d0c]">
                      {formatCompactNgn(walletBalanceKobo)}
                    </div>
                    <div className="text-[10px] font-bold text-[#57423a]">
                      Wallet
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* 2. Main Split: Workspace Tools + Account & Payouts + Devices & Session */}
          <div className="rw-account-split">
            {/* Workspace Tools Section */}
            <section
              className="rw-account-split-workspace flex flex-col gap-4"
              aria-labelledby="workspace-heading"
            >
              {/* Desktop Workspace Header + Filter */}
              <div className="rw-account-desktop-only">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                  <div>
                    <h2
                      id="workspace-heading"
                      className="m-0 text-[24px] font-bold leading-[32px] tracking-tight text-[#1a1c1b]"
                    >
                      Your ReWorth Workspace
                    </h2>
                    <p className="mt-1 mb-0 text-[14px] text-[#57423a]">
                      Everything you need to value, list, swap, and manage your
                      Lagos circular activity.
                    </p>
                  </div>

                  <Segmented
                    className="rw-account-segmented shrink-0 self-start"
                    value={toolFilter}
                    onChange={(val) => setToolFilter(val as FilterValue)}
                    options={[
                      { label: `All (${allTools.length})`, value: "all" },
                      { label: "Smart Tools", value: "ai" },
                      { label: "Selling", value: "commerce" },
                      { label: "Community", value: "community" },
                    ]}
                  />
                </div>
              </div>

              {/* Mobile Workspace Header */}
              <div className="rw-account-mobile-only">
                <div className="flex items-center justify-between">
                  <h2 className="m-0 text-[18px] font-semibold text-[#1a1c1b]">
                    Workspace &amp; Tools
                  </h2>
                  <span className="text-[10px] font-bold text-[#57423a]">
                    {allTools.length} services
                  </span>
                </div>
              </div>

              {/* Desktop 3-Column / Mobile 2-Column Workspace Grid */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-2 xl:grid-cols-3 lg:gap-4">
                {filteredTools.map((tool) => {
                  const circleStyle = toneStyles(tool.tone);
                  const cardContent = (
                    <Card
                      className={
                        tool.comingSoon
                          ? "rw-account-tool-card rw-account-tool-card--disabled"
                          : "rw-account-tool-card"
                      }
                      styles={{
                        body: {
                          padding: 16,
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          gap: 12,
                        },
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full lg:h-11 lg:w-11"
                          style={circleStyle}
                        >
                          {tool.icon}
                        </div>

                        {tool.comingSoon ? (
                          <Tag
                            bordered={false}
                            style={{
                              margin: 0,
                              borderRadius: 999,
                              backgroundColor: "#eeeeec",
                              color: "#57423a",
                              fontSize: 10,
                              fontWeight: 700,
                              padding: "1px 10px",
                            }}
                          >
                            Coming soon
                          </Tag>
                        ) : (
                          <div className="rw-account-desktop-only">
                            {tool.badge ? (
                              <Tag
                                bordered={false}
                                style={{
                                  margin: 0,
                                  borderRadius: 999,
                                  backgroundColor:
                                    tool.href === "/orders"
                                      ? "#ffdbce"
                                      : "#eeeeec",
                                  color:
                                    tool.href === "/orders"
                                      ? "#370e00"
                                      : "#1a1c1b",
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: "1px 10px",
                                }}
                              >
                                {tool.badge}
                              </Tag>
                            ) : (
                              <ArrowRightOutlined className="rw-tool-arrow" />
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <h3 className="m-0 text-[14px] font-semibold leading-[20px] text-[#1a1c1b] lg:text-[18px] lg:leading-[26px]">
                          {tool.label}
                        </h3>
                        <p className="rw-account-desktop-only mb-0 mt-1 text-[12px] leading-[18px] text-[#57423a]">
                          {tool.description}
                        </p>
                      </div>
                    </Card>
                  );

                  if (tool.comingSoon) {
                    return (
                      <div
                        key={tool.href}
                        aria-disabled="true"
                        className="block h-full select-none"
                      >
                        {cardContent}
                      </div>
                    );
                  }

                  return (
                    <Link key={tool.href} href={tool.href} className="block h-full">
                      {cardContent}
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Account & Payouts Summary Rail */}
            <section
              className="rw-account-split-payouts"
              aria-labelledby="payouts-heading"
            >
              <Card
                className="rw-account-surface-card"
                styles={{ body: { padding: 20 } }}
              >
                <div className="flex flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <h2
                      id="payouts-heading"
                      className="m-0 text-[18px] font-semibold text-[#1a1c1b]"
                    >
                      Account &amp; Payouts
                    </h2>
                    <span className="text-[10px] font-bold text-[#57423a]">
                      <span className="rw-account-desktop-only">
                        Click to manage
                      </span>
                      <span className="rw-account-mobile-only">
                        Tap to manage
                      </span>
                    </span>
                  </div>

                  {/* Row 1: Profile (Desktop Rail) */}
                  <div className="rw-account-desktop-only">
                    <div className="rw-account-summary-row">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: "#ffdbce",
                            color: "#9e3d0c",
                          }}
                        >
                          <IdcardOutlined style={{ fontSize: 17 }} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-[#1a1c1b]">
                            Profile
                          </div>
                          <div className="truncate text-[12px] text-[#57423a]">
                            {heroName} • {locationText}
                          </div>
                        </div>
                      </div>
                      <Button
                        size="small"
                        shape="round"
                        onClick={() => setProfileModalOpen(true)}
                        style={{
                          backgroundColor: "#ffffff",
                          borderColor: "transparent",
                          color: "#1a1c1b",
                          fontWeight: 600,
                          boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                        }}
                      >
                        Edit
                      </Button>
                    </div>
                  </div>

                  {/* Row 2: Verification */}
                  <div className="rw-account-summary-row">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: "#d0e1fc",
                          color: "#4f6076",
                        }}
                      >
                        <SafetyCertificateOutlined style={{ fontSize: 17 }} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#1a1c1b]">
                          Verification
                        </div>
                        <div className="truncate text-[12px] text-[#57423a]">
                          {verificationSummary}
                        </div>
                      </div>
                    </div>
                    <Button
                      type={
                        me.verificationLevels.L3_IDENTITY
                          ? "default"
                          : "primary"
                      }
                      size="small"
                      shape="round"
                      onClick={() => setVerifyModalOpen(true)}
                      style={
                        me.verificationLevels.L3_IDENTITY
                          ? {
                              backgroundColor: "#ffffff",
                              borderColor: "transparent",
                              color: "#1a1c1b",
                              fontWeight: 600,
                            }
                          : { fontWeight: 600, boxShadow: "none" }
                      }
                    >
                      {me.verificationLevels.L3_IDENTITY ? "View" : "Verify"}
                    </Button>
                  </div>

                  {/* Row 3: Delivery Address */}
                  <div className="rw-account-summary-row">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: "#ffdcc4",
                          color: "#8b4c11",
                        }}
                      >
                        <CarOutlined style={{ fontSize: 17 }} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#1a1c1b]">
                          Delivery address
                        </div>
                        <div className="truncate text-[12px] text-[#57423a]">
                          {addressSummary}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="small"
                      shape="round"
                      onClick={() => setAddressModalOpen(true)}
                      style={{
                        backgroundColor: "#ffffff",
                        borderColor: "transparent",
                        color: "#1a1c1b",
                        fontWeight: 600,
                        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                      }}
                    >
                      {me.deliveryAddress ? "Edit" : "Add"}
                    </Button>
                  </div>

                  {/* Row 4: Bank Details */}
                  <div className="rw-account-summary-row flex-col !items-stretch">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: "#d0e1fc",
                            color: "#4f6076",
                          }}
                        >
                          <BankOutlined style={{ fontSize: 17 }} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-[#1a1c1b]">
                            Bank details
                          </div>
                          <div className="truncate text-[12px] tabular-nums text-[#57423a]">
                            {payout
                              ? `${payout.bankName} ${payout.accountNumberMasked}`
                              : "No payout account yet"}
                          </div>
                        </div>
                      </div>
                      <Button
                        size="small"
                        shape="round"
                        onClick={() => setBankModalOpen(true)}
                        style={{
                          backgroundColor: "#ffffff",
                          borderColor: "transparent",
                          color: "#1a1c1b",
                          fontWeight: 600,
                          boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                        }}
                      >
                        {payout ? "Change" : "Add"}
                      </Button>
                    </div>

                    <div
                      className="rw-account-desktop-only mt-1 pt-2"
                      style={{
                        borderTop: "1px solid rgba(222, 192, 182, 0.3)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[10px] font-bold uppercase text-[#57423a]">
                          {payout
                            ? payoutDisplayName(payout)
                            : "Set up bank payouts"}
                        </span>
                        <Link
                          href="/selling/wallet"
                          className="shrink-0 text-[10px] font-bold text-[#9e3d0c] hover:underline"
                        >
                          View wallet
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            </section>

            {/* Devices & Session Card */}
            <section
              className="rw-account-split-session"
              aria-labelledby="session-heading"
            >
              <Card
                className="rw-account-surface-card"
                styles={{ body: { padding: 20 } }}
              >
                <div className="flex flex-col gap-3.5">
                  <h2
                    id="session-heading"
                    className="m-0 text-[18px] font-semibold text-[#1a1c1b]"
                  >
                    Devices &amp; Session
                  </h2>

                  {devices.length > 0 ? (
                    <div className="rw-account-summary-row !justify-start">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: "#d0e1fc",
                          color: "#4f6076",
                        }}
                      >
                        <LaptopOutlined style={{ fontSize: 17 }} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#1a1c1b]">
                          {devices[0].name}
                        </div>
                        <div className="truncate text-[12px] tabular-nums text-[#57423a]">
                          {devices[0].platform} • last seen{" "}
                          {new Date(devices[0].lastSeenAt).toLocaleString(
                            "en-NG",
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rw-account-summary-row !justify-start text-[12px] text-[#57423a]">
                      No active devices recorded yet.
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      shape="round"
                      size="large"
                      onClick={signOut}
                      loading={busyAction === "logout"}
                      disabled={busyAction !== null}
                      className="flex-1"
                      style={{
                        height: 42,
                        borderColor: "#dec0b6",
                        color: "#1a1c1b",
                        fontWeight: 600,
                      }}
                    >
                      {busyAction === "logout" ? "Signing out…" : "Sign out"}
                    </Button>
                    <Button
                      type="text"
                      danger
                      shape="round"
                      size="large"
                      onClick={() => setDeleteModalOpen(true)}
                      disabled={busyAction !== null}
                      style={{ height: 42, fontWeight: 600 }}
                    >
                      Delete account
                    </Button>
                  </div>
                </div>
              </Card>
            </section>
          </div>

          {/* Progressive-Disclosure Ant Design Modals */}
          <EditProfileModal
            open={profileModalOpen}
            me={me}
            cities={cities}
            city={city}
            areas={areas}
            displayName={displayName}
            community={community}
            onChangeCity={setCity}
            onChangeCommunity={setCommunity}
            onChangeDisplayName={setDisplayName}
            onClose={() => setProfileModalOpen(false)}
            onSaved={(updated) => {
              setMe(updated);
              setDisplayName(updated.profile?.displayName ?? "");
              setCommunity(updated.profile?.preferredCommunity?.trim() ?? "");
              setProfileModalOpen(false);
              message.success("Profile updated");
            }}
          />

          <VerificationModal
            open={verifyModalOpen}
            me={me}
            onClose={() => setVerifyModalOpen(false)}
            onVerified={() => {
              setMe((current) =>
                current
                  ? {
                      ...current,
                      identityVerifiedBadge: true,
                      verificationLevels: {
                        ...current.verificationLevels,
                        L3_IDENTITY: true,
                      },
                    }
                  : current,
              );
              setVerifyModalOpen(false);
              message.success("Identity verified");
            }}
          />

          <DeliveryAddressModal
            open={addressModalOpen}
            me={me}
            onClose={() => setAddressModalOpen(false)}
            onSaved={(updated) => {
              setMe(updated);
              setAddressModalOpen(false);
              message.success("Delivery address saved");
            }}
          />

          <BankDetailsModal
            open={bankModalOpen}
            payout={payout}
            banks={payoutBanks}
            onClose={() => setBankModalOpen(false)}
            onSaved={(account, warning) => {
              setPayout(account);
              setBankModalOpen(false);
              if (warning) {
                message.warning(warning);
              } else {
                message.success("Bank details saved");
              }
            }}
          />

          <AccountDeleteModal
            open={deleteModalOpen}
            busy={busyAction === "delete"}
            onClose={() => {
              if (busyAction !== "delete") setDeleteModalOpen(false);
            }}
            onConfirm={() => void confirmDeleteAccount()}
          />
        </>
      ) : null}
    </AccountShell>
  );
}
