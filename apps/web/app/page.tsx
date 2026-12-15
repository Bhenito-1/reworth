"use client";

import { Suspense } from "react";
import { Skeleton } from "@reworth/ui-web";
import { DiscoveryHomePage } from "../components/discovery/DiscoveryHomePage";

export default function RootPage() {
  const fallback = (
    <main className="min-h-[100dvh] bg-[var(--rw-bg)] px-4 py-8">
      <Skeleton
        className="mx-auto h-12 w-full max-w-6xl"
        label="Loading"
      />
    </main>
  );

  return (
    <Suspense fallback={fallback}>
      <DiscoveryHomePage />
    </Suspense>
  );
}
