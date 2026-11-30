import type { ReactNode } from "react";
import {
  GiftOutlined,
  InteractionOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  ShoppingOutlined,
  SwapOutlined,
  TagOutlined,
} from "@ant-design/icons";

export type LoginSlide = {
  key: "buy" | "sell" | "swap" | "gift";
  label: string;
  icon: ReactNode;
  /** Accent used for kicker, badge dot and quote author on the dark hero. */
  accent: string;
  image: string;
  imageAlt: string;
  // Desktop showcase copy
  badge: string;
  kicker: string;
  title: ReactNode;
  body: string;
  metric: string;
  quote: string;
  author: string;
  role: string;
  // Mobile carousel copy (shorter, from the mobile mock)
  mobile: {
    badge: string;
    meetups: string;
    kicker: string;
    headline: string;
    circle: string;
    quote: string;
    author: string;
    avatars: { initials: string; color: string }[];
  };
};

export const SLIDES: LoginSlide[] = [
  {
    key: "buy",
    label: "Buy",
    icon: <ShoppingOutlined />,
    accent: "#b7c8e2",
    image:
      "https://images.unsplash.com/photo-1757830034050-82ff5713fba7?auto=format&fit=crop&w=1600&q=80",
    imageAlt: "A shopper browsing preloved clothes in a vintage store",
    badge: "Verified Preloved Finds",
    kicker: "Inspect first · pay safely",
    title: (
      <>
        Buy smart.
        <br />
        Pay only when it checks out.
      </>
    ),
    body: "Browse phones, furniture, fashion and studio gear from verified Lagos sellers. Your payment stays in escrow until you have inspected the item.",
    metric: "Buyer Protection · on every in-app payment",
    quote:
      "Found a barely-used standing desk in Yaba, checked it over at a partner cafe meetup, and only then released payment. Easiest buy I've made.",
    author: "Kemi Ojo",
    role: "Product Designer, Yaba",
    mobile: {
      badge: "Buyer Protection · Escrow Payments",
      meetups: "Inspect at Meetups: Yaba · Ikeja · VI",
      kicker: "Verified preloved finds",
      headline: "Buy smart. Pay only when it checks out.",
      circle: "Smart Buyers · Escrow Protected",
      quote: "Checked my desk at a cafe meetup before paying. Zero stress.",
      author: "Kemi O., Yaba",
      avatars: [
        { initials: "KO", color: "#4f6076" },
        { initials: "IA", color: "#bf5424" },
        { initials: "BE", color: "#8b4c11" },
      ],
    },
  },
  {
    key: "sell",
    label: "Sell",
    icon: <TagOutlined />,
    accent: "#fcd34d",
    image:
      "https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=1600&q=80",
    imageAlt: "A creator inspecting preloved camera gear",
    badge: "Fair Preloved Commerce",
    kicker: "Instant valuation · escrow protected",
    title: (
      <>
        Sell conscious.
        <br />
        Unlock real worth.
      </>
    ),
    body: "Turn unused gadgets, designer apparel, and studio gear into instant cash. Meet safely at vetted cafes and receive escrow payment the instant you hand over the item.",
    metric: "Recirculate Safely in Lagos",
    quote:
      "Sold my secondary Sony FX3 kit in 2 hours. Met at a verified cafe on Admiralty Way, inspected together, and funds cleared immediately into my Lagos wallet.",
    author: "Femi Kuti-Davies",
    role: "Tech Creator, Lekki Phase 1",
    mobile: {
      badge: "Fair Value · Instant Liquidity",
      meetups: "Cafe Meetups: Lekki · Ikoyi",
      kicker: "Escrow-secured resale",
      headline: "Sell conscious. Unlock real worth.",
      circle: "Escrow Resale · Instant Wallet",
      quote: "Sold vintage Leica gear safely at our local cafe with instant wallet escrow.",
      author: "Femi K., Lekki",
      avatars: [
        { initials: "FK", color: "#b45309" },
        { initials: "DB", color: "#9e3d0c" },
        { initials: "TO", color: "#4f6076" },
      ],
    },
  },
  {
    key: "swap",
    label: "Swap",
    icon: <SwapOutlined />,
    accent: "#ffb598",
    image:
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1600&q=80",
    imageAlt: "Friends gathered at a community swap meetup",
    badge: "Fair Preloved Commerce",
    kicker: "Zero waste · maximum value",
    title: (
      <>
        Pass it forward.
        <br />
        Swap with verified Lagosians.
      </>
    ),
    body: "From vintage cameras to studio gear — give preloved items a second life with verified neighbours.",
    metric: "Beta Swappers · Verified Community",
    quote:
      "ReWorth changed how our design studio in Victoria Island sources tech gear and props. Zero friction, zero counterfeit risk, pure community.",
    author: "Tunde Adesina",
    role: "Creative Lead at ArcLagos, Lekki",
    mobile: {
      badge: "Founding Lagos Cohort · Early Access",
      meetups: "Safe Meetups: Lekki · VI · Yaba",
      kicker: "Lagos peer-to-peer hub",
      headline: "Pass it forward. Swap with verified Lagosians.",
      circle: "Beta Swappers · Verified Community",
      quote: "ReWorth changed how we source tech in VI. Zero friction, pure community.",
      author: "Tunde A.",
      avatars: [
        { initials: "TA", color: "#bf5424" },
        { initials: "FO", color: "#4f6076" },
        { initials: "CN", color: "#8b4c11" },
      ],
    },
  },
  {
    key: "gift",
    label: "Gift",
    icon: <GiftOutlined />,
    accent: "#6ee7b7",
    image:
      "https://images.unsplash.com/photo-1625552187571-7ee60ac43d2b?auto=format&fit=crop&w=1600&q=80",
    imageAlt: "Two hands passing a wrapped gift",
    badge: "Lagos Freecycle Movement",
    kicker: "Zero barriers · pure community",
    title: (
      <>
        Give freely.
        <br />
        Spark joy across Lagos.
      </>
    ),
    body: "Pass on books, plants, vinyl, or studio essentials to someone who will cherish them — no strings attached.",
    metric: "Gifting Champions · 2,400+ acts of kindness",
    quote:
      "Gifting my design reference library connected me with the warmest young creatives in Yaba. It feels good to give.",
    author: "Amina Bello",
    role: "Community Organizer, Yaba",
    mobile: {
      badge: "Free Sharing · 100% Free",
      meetups: "Neighbourhood Gifting: Yaba · Ikeja",
      kicker: "Community freecycle",
      headline: "Give freely. Spark joy across Lagos.",
      circle: "Gifting Circle · Freecycle Lagos",
      quote: "Passed along our architecture reference books and plant cuttings in minutes.",
      author: "Amina B., Yaba",
      avatars: [
        { initials: "AB", color: "#047857" },
        { initials: "KO", color: "#4f6076" },
        { initials: "ZM", color: "#bf5424" },
      ],
    },
  },
];

export const TRUST = [
  {
    title: "Safe Public Meetups",
    body: "Curated cafe & co-working partner spots in Lekki, VI and Yaba for stress-free face-to-face exchanges.",
    icon: <ShopOutlined />,
    tint: "#ffdbce",
    ink: "#370e00",
  },
  {
    title: "In-Person Escrow Inspection",
    body: "Inspect items hand-to-hand; funds or swap credits are released only when both parties confirm.",
    icon: <SafetyCertificateOutlined />,
    tint: "#d2e4fe",
    ink: "#0a1c30",
  },
  {
    title: "Direct Swap or Cash Balance",
    body: "Zero hidden fees on pure peer-to-peer item swaps, with escrow-protected cash top-ups via your Lagos wallet.",
    icon: <InteractionOutlined />,
    tint: "#ffdcc4",
    ink: "#2f1400",
  },
];
