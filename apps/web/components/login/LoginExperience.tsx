"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Flex,
  Form,
  Input,
  Row,
  Segmented,
  Space,
  Tag,
  Typography,
} from "antd";
import {
  ArrowRightOutlined,
  CheckCircleFilled,
  GlobalOutlined,
  LeftOutlined,
  LockOutlined,
  MailOutlined,
  QuestionCircleOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  ThunderboltFilled,
} from "@ant-design/icons";
import { apiFetch, ApiError } from "../../lib/api";
import { isAuthed, setTokens } from "../../lib/auth";
import { brandPublic } from "../../lib/brand";
import type { MeResponse } from "../../lib/types";
import { SLIDES, TRUST } from "./loginContent";
import { MobileHeroCarousel } from "./MobileHeroCarousel";

type AuthTab = "login" | "signup";
type LoginFields = { email: string; password: string; code?: string };

const AUTO_ADVANCE_MS = 6000;

/**
 * True when the account has no preferred area yet (e.g. they left during the
 * profile step after signing up). Fails open so a /me hiccup never blocks login.
 */
async function needsProfileSetup(token: string): Promise<boolean> {
  try {
    const me = await apiFetch<MeResponse>("/me", { token });
    return !me.profile?.preferredCommunity?.trim();
  } catch {
    return false;
  }
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

export function LoginExperience() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";
  const safeNext =
    nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
  const [form] = Form.useForm<LoginFields>();
  const [tab, setTab] = useState<AuthTab>(
    searchParams.get("mode") === "signup" ? "signup" : "login",
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [slide, setSlide] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (isAuthed()) router.replace(safeNext);
  }, [router, safeNext]);

  // One timer drives both heroes; restarts after every manual change.
  useEffect(() => {
    if (heroPaused || reducedMotion) return;
    const id = window.setTimeout(() => {
      setSlide((current) => (current + 1) % SLIDES.length);
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(id);
  }, [slide, heroPaused, reducedMotion]);

  function switchTab(value: AuthTab) {
    setTab(value);
    setPendingEmail(null);
    setError(null);
    form.setFields([
      { name: "password", errors: [] },
      { name: "code", value: "", errors: [] },
    ]);
  }

  async function onFinish(values: LoginFields) {
    setError(null);
    const email = values.email.trim().toLowerCase();
    setLoading(true);
    try {
      if (pendingEmail) {
        const code = (values.code ?? "").trim();
        if (!/^\d{6}$/.test(code)) {
          setError("Enter the 6-digit code from your email");
          return;
        }
        const res = await apiFetch<{ accessToken: string; refreshToken: string }>(
          "/auth/email-otp/verify",
          {
            method: "POST",
            body: {
              email: pendingEmail,
              code,
              device: { name: "ReWorth Web", platform: "WEB" },
            },
          },
        );
        setTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
        // New account: set display name and area before entering the app.
        router.replace(`/onboarding/profile?next=${encodeURIComponent(safeNext)}`);
        return;
      }

      if (tab === "signup") {
        await apiFetch("/auth/register", {
          method: "POST",
          body: {
            email,
            password: values.password,
            displayName: email.split("@")[0],
            device: { name: "ReWorth Web", platform: "WEB" },
          },
        });
        setPendingEmail(email);
        form.setFieldValue("code", "");
        return;
      }

      const res = await apiFetch<{ accessToken: string; refreshToken: string }>(
        "/auth/login",
        {
          method: "POST",
          body: {
            email,
            password: values.password,
            device: { name: "ReWorth Web", platform: "WEB" },
          },
        },
      );
      setTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
      router.replace(
        // Couriers sign in here too; the shopping-area step does not apply to them.
        !safeNext.startsWith("/driver") && (await needsProfileSetup(res.accessToken))
          ? `/onboarding/profile?next=${encodeURIComponent(safeNext)}`
          : safeNext,
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not reach ReWorth. Try again in a moment.",
      );
    } finally {
      setLoading(false);
    }
  }

  const current = SLIDES[slide];
  const isSignup = tab === "signup";
  const goToSlide = (index: number) =>
    setSlide((index + SLIDES.length) % SLIDES.length);

  return (
    <div className="rw-login">
      <header className="rw-login-header">
        <Flex className="rw-login-wrap" align="center" justify="space-between" gap={12}>
          <Link href="/" className="rw-login-brand" aria-label="ReWorth home">
            <Image
              src={brandPublic.mark}
              alt=""
              width={40}
              height={40}
              priority
              className="rw-login-logo"
            />
            <span className="rw-login-brand-text">
              <span className="rw-login-brand-name">ReWorth</span>
              <span className="rw-login-brand-meta">
                <span className="rw-login-hub">
                  <span className="rw-login-hub-dot" />
                  Lagos Hub
                </span>
                <span className="rw-login-tagline">Circular living marketplace</span>
              </span>
            </span>
          </Link>
          <Space size="middle">
            <Tag
              className="rw-hide-mobile"
              icon={<GlobalOutlined />}
              style={{ borderRadius: 999, marginInlineEnd: 0 }}
            >
              EN
            </Tag>
            <Link href="/support" className="rw-login-support" aria-label="Support">
              <QuestionCircleOutlined />
              <span className="rw-hide-mobile">Support</span>
            </Link>
          </Space>
        </Flex>
      </header>

      <main className="rw-login-wrap rw-login-main">
        <div className="rw-login-banner">
          <Alert
            showIcon
            type="warning"
            icon={
              <span className="rw-login-banner-icon">
                <ThunderboltFilled />
              </span>
            }
            title={
              <>
                <strong>Lagos Community Meetups:</strong>{" "}
                <span>Vetted cafe &amp; public partner spots in Lekki, VI &amp; Yaba</span>
              </>
            }
          />
        </div>

        <div className="rw-only-mobile">
          <MobileHeroCarousel
            slide={slide}
            onSlideChange={goToSlide}
            onPauseChange={setHeroPaused}
            reducedMotion={reducedMotion}
          />
        </div>

        <Row gutter={[24, 24]} align="stretch">
          <Col xs={24} lg={11} xl={10}>
            <Card className="rw-login-card" variant="borderless">
              <Segmented<AuthTab>
                block
                size="large"
                className="rw-login-switch"
                value={tab}
                onChange={switchTab}
                options={[
                  { label: "Member Sign In", value: "login" },
                  { label: "Quick Onboard", value: "signup" },
                ]}
              />

              <div className={`rw-login-intro${pendingEmail ? " is-otp" : ""}`}>
                <div className="rw-login-kicker">
                  <span className="rw-login-kicker-dot" />
                  Lagos Safe Circular Exchange
                </div>
                <h1 className="rw-login-title">
                  {pendingEmail
                    ? "Check your inbox."
                    : isSignup
                      ? "Start swapping in Lagos today."
                      : "Welcome back to circular living."}
                </h1>
                <p className="rw-login-subtitle">
                  {pendingEmail ? (
                    <>
                      We sent a 6-digit code to <strong>{pendingEmail}</strong>. Enter it
                      below to activate your account.
                    </>
                  ) : isSignup ? (
                    "Join the founding cohort giving preloved goods their highest second value."
                  ) : (
                    "Reclaim value, swap trusted electronics and home goods, or redeem community points across Lagos."
                  )}
                </p>
              </div>

              <Form
                form={form}
                layout="vertical"
                className="rw-login-form"
                requiredMark={false}
                onFinish={(values) => void onFinish(values)}
              >
                <Form.Item
                  label="Email address"
                  name="email"
                  hidden={Boolean(pendingEmail)}
                  rules={[
                    { required: true, message: "Email is required" },
                    { type: "email", message: "Enter a valid email" },
                  ]}
                >
                  <Input
                    size="large"
                    variant="filled"
                    type="email"
                    inputMode="email"
                    prefix={<MailOutlined />}
                    autoComplete="email"
                    placeholder="e.g. tunde@reworth.ng"
                  />
                </Form.Item>

                {!pendingEmail ? (
                  <>
                    {/* Custom label row so "Forgot?" sits beside the label, never over the input. */}
                    <div className="rw-login-field-head">
                      <label htmlFor="rw-login-password">Password</label>
                      {isSignup ? null : (
                        <Link href="/forgot-password" className="rw-login-forgot">
                          Forgot?
                        </Link>
                      )}
                    </div>
                    <Form.Item
                      className="rw-login-password-item"
                      name="password"
                      rules={[
                        { required: true, message: "Password is required" },
                        { min: 8, message: "Minimum 8 characters" },
                      ]}
                    >
                      <Input.Password
                        id="rw-login-password"
                        size="large"
                        variant="filled"
                        prefix={<LockOutlined />}
                        autoComplete={isSignup ? "new-password" : "current-password"}
                        placeholder={isSignup ? "At least 8 characters" : "Enter your password"}
                      />
                    </Form.Item>
                  </>
                ) : (
                  <Form.Item
                    className="rw-login-otp"
                    label="6-digit email code"
                    name="code"
                    rules={[{ required: true, message: "Enter the code from your inbox" }]}
                  >
                    <Input.OTP
                      size="large"
                      variant="filled"
                      length={6}
                      formatter={(value) => value.replace(/\D/g, "")}
                    />
                  </Form.Item>
                )}

                {error ? (
                  <Alert
                    type="error"
                    showIcon
                    title={error}
                    className="rw-login-error"
                    role="alert"
                  />
                ) : null}

                <Button
                  className="rw-login-cta"
                  type="primary"
                  htmlType="submit"
                  size="large"
                  block
                  loading={loading}
                  icon={<ArrowRightOutlined />}
                  iconPlacement="end"
                >
                  {pendingEmail
                    ? "Verify email"
                    : isSignup
                      ? "Create Free Account"
                      : "Log in to ReWorth"}
                </Button>

                {isSignup && !pendingEmail ? (
                  <p className="rw-login-consent">
                    By clicking <strong>Create Free Account</strong>, you agree to
                    ReWorth&rsquo;s{" "}
                    <Link href="/terms" target="_self" rel="noopener noreferrer">
                      Terms of Use
                    </Link>
                    .
                  </p>
                ) : null}

                {pendingEmail ? (
                  <Button
                    type="link"
                    block
                    className="rw-login-back"
                    icon={<LeftOutlined />}
                    onClick={() => {
                      setPendingEmail(null);
                      setError(null);
                    }}
                  >
                    Use a different email
                  </Button>
                ) : null}
              </Form>

              <div className={`rw-login-perk${isSignup ? " is-active" : ""}`}>
                <span className="rw-login-perk-icon" aria-hidden>
                  <SafetyCertificateOutlined />
                </span>
                <div>
                  <strong>Founding Cohort Access</strong>
                  <p>
                    Join our founding cohort to start swapping preloved goods safely
                    across Lagos with zero fees and verified escrow protection.
                  </p>
                  {!isSignup ? (
                    <Button
                      type="link"
                      size="small"
                      className="rw-login-perk-link"
                      onClick={() => switchTab("signup")}
                    >
                      Quick Onboard <ArrowRightOutlined />
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="rw-login-card-foot rw-hide-mobile">
                <Space size={6}>
                  <SafetyCertificateOutlined />
                  256-Bit Bank-grade Escrow Security
                </Space>
                <Space size={6}>
                  <span className="rw-login-beta-dot" />
                  Founding Cohort Beta
                </Space>
              </div>
            </Card>
          </Col>

          <Col xs={24} lg={13} xl={14} className="rw-only-desktop">
            <div className="rw-login-hero">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={current.image}
                alt={current.imageAlt}
                onError={(event) => {
                  event.currentTarget.src = brandPublic.onboarding;
                }}
              />
              <div className="rw-login-hero-shade" />
              <div
                className="rw-login-hero-inner"
                onMouseEnter={() => setHeroPaused(true)}
                onMouseLeave={() => setHeroPaused(false)}
              >
                <Flex justify="space-between" align="flex-start" wrap gap={8}>
                  <Tag
                    className="rw-login-glass"
                    style={{ borderRadius: 999, paddingInline: 12, paddingBlock: 6 }}
                  >
                    {current.badge}
                  </Tag>
                  <div className="rw-login-mode-tabs" role="tablist" aria-label="Marketplace modes">
                    {SLIDES.map((item, index) => (
                      <button
                        key={item.key}
                        type="button"
                        role="tab"
                        aria-selected={index === slide}
                        className={index === slide ? "is-active" : undefined}
                        onClick={() => goToSlide(index)}
                      >
                        {index + 1}. {item.label}
                      </button>
                    ))}
                  </div>
                </Flex>

                <div style={{ maxWidth: 520, margin: "24px 0" }}>
                  <Tag color="gold" style={{ borderRadius: 999, textTransform: "uppercase" }}>
                    {current.kicker}
                  </Tag>
                  <h2>{current.title}</h2>
                  <Typography.Paragraph
                    style={{ color: "rgba(255,255,255,0.9)", marginBottom: 16 }}
                  >
                    {current.body}
                  </Typography.Paragraph>
                  <Space className="rw-login-glass" style={{ borderRadius: 999, padding: 8 }}>
                    <Avatar.Group>
                      {current.mobile.avatars.map((a) => (
                        <Avatar key={a.initials} style={{ background: a.color }}>
                          {a.initials}
                        </Avatar>
                      ))}
                    </Avatar.Group>
                    <span style={{ paddingRight: 8, fontSize: 12, fontWeight: 600 }}>
                      {current.metric}
                    </span>
                  </Space>
                </div>

                <div className="rw-login-quote">
                  <Flex gap={12} align="flex-start">
                    <Avatar style={{ background: "#ffdbce", color: "#370e00" }}>“</Avatar>
                    <div>
                      <p>“{current.quote}”</p>
                      <Space size={6} style={{ marginTop: 8, fontSize: 12, color: "#57423a" }}>
                        <strong>{current.author}</strong>
                        <span>· {current.role}</span>
                        <CheckCircleFilled style={{ color: "#9e3d0c" }} />
                      </Space>
                    </div>
                  </Flex>
                </div>
              </div>
              <div className="rw-login-hero-nav">
                <Button
                  shape="circle"
                  aria-label="Previous story"
                  icon={<LeftOutlined />}
                  onClick={() => goToSlide(slide - 1)}
                />
                <Button
                  shape="circle"
                  aria-label="Next story"
                  icon={<RightOutlined />}
                  onClick={() => goToSlide(slide + 1)}
                />
              </div>
            </div>
          </Col>
        </Row>

        <section className="rw-login-trust" aria-labelledby="rw-trust-title">
          <h3 id="rw-trust-title" className="rw-login-section-title">
            Why swap on ReWorth Lagos
          </h3>
          <Row gutter={[16, 10]}>
            {TRUST.map((item) => (
              <Col key={item.title} xs={24} md={8}>
                <Card className="rw-login-trust-card" variant="borderless">
                  <Flex gap={12} align="center">
                    <Avatar
                      className="rw-login-trust-icon"
                      style={{ background: item.tint, color: item.ink }}
                      icon={item.icon}
                    />
                    <div className="rw-login-trust-text">
                      <span className="rw-login-trust-title">{item.title}</span>
                      <span className="rw-login-trust-body">{item.body}</span>
                    </div>
                  </Flex>
                </Card>
              </Col>
            ))}
          </Row>
        </section>

        <p className="rw-login-footnote rw-only-mobile">
          <LockOutlined /> 256-Bit Bank-grade Escrow · Founding Cohort Beta
        </p>
      </main>

      <footer className="rw-login-footer">
        <Flex className="rw-login-wrap rw-login-footer-inner" justify="space-between" align="center" wrap gap={8}>
          <span className="rw-login-copyright">
            © 2026 ReWorth Circular Inc. · Lagos Chapter Hub
          </span>
          <nav className="rw-login-footer-links" aria-label="Legal">
            <Link href="/support">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/support">Trust &amp; Safety</Link>
          </nav>
        </Flex>
      </footer>
    </div>
  );
}
