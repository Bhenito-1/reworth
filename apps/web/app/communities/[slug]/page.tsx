"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Button, EmptyState, Skeleton, Toast } from "@reworth/ui-web";
import { BackLink } from "../../../components/BackLink";
import { DiscoveryListingCard } from "../../../components/discovery/DiscoveryListingCard";
import { ApiError } from "../../../lib/api";
import { getAccessToken } from "../../../lib/auth";
import {
  createCommunityInvite,
  getEstateCommunity,
  listCommunityListings,
  listMyCommunities,
  requestJoinCommunity,
  type EstateCommunityDetail,
} from "../../../lib/estate-communities";
import { listingPdpHref, sentenceCaseLabel } from "../../../lib/listings";
import type { PublicListing } from "../../../lib/types";

export default function CommunityDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const router = useRouter();

  const [community, setCommunity] = useState<EstateCommunityDetail | null>(
    null,
  );
  const [listings, setListings] = useState<PublicListing[]>([]);
  const [listingsError, setListingsError] = useState<string | null>(null);
  const [membershipId, setMembershipId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    setListingsError(null);
    try {
      const token = getAccessToken();
      const detail = await getEstateCommunity(slug, token);
      setCommunity(detail);

      if (token) {
        try {
          const mine = await listMyCommunities(token);
          const match = mine.items.find((m) => m.community.id === detail.id);
          setMembershipId(match?.membershipId ?? null);
        } catch {
          setMembershipId(null);
        }
      }

      try {
        const listRes = await listCommunityListings(detail.id, token);
        setListings(listRes.items ?? []);
      } catch (err) {
        setListings([]);
        setListingsError(
          err instanceof ApiError
            ? err.message
            : "Listings unavailable for this community",
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Community not found");
      setCommunity(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  function requireAuth(): string | null {
    const token = getAccessToken();
    if (!token) {
      setToast("Sign in to continue");
      router.push("/");
      return null;
    }
    return token;
  }

  async function onJoin() {
    if (!community) return;
    const token = requireAuth();
    if (!token) return;
    setBusy(true);
    try {
      await requestJoinCommunity(token, community.id);
      setToast(
        community.privacy === "PUBLIC"
          ? "You’re in"
          : "Join request sent — awaiting approval",
      );
      await load();
    } catch (err) {
      setToast(err instanceof ApiError ? err.message : "Join failed");
    } finally {
      setBusy(false);
    }
  }

  async function onInvite() {
    if (!community) return;
    const token = requireAuth();
    if (!token) return;
    setBusy(true);
    try {
      const invite = await createCommunityInvite(token, community.id, {
        maxUses: 5,
        expiryDays: 7,
      });
      setInviteCode(invite.code);
      setToast("Invite code ready — share with friends");
    } catch (err) {
      setToast(err instanceof ApiError ? err.message : "Could not create invite");
    } finally {
      setBusy(false);
    }
  }

  const isMember = Boolean(community?.isMember);
  const pending = community?.membershipStatus === "INVITED";

  return (
    <main className="min-h-[100dvh] bg-[var(--rw-bg)] text-[var(--rw-ink)]">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <header className="mb-6 flex items-center justify-between gap-4">
          <BackLink href="/communities" />
          <Link
            href="/account/communities"
            className="text-sm font-medium text-[var(--rw-accent)] hover:underline"
          >
            My communities
          </Link>
        </header>

        {loading ? (
          <div className="space-y-4" aria-busy="true">
            <Skeleton className="h-8 w-56" label="Loading community" />
            <Skeleton className="h-24 w-full" label="Loading about" />
          </div>
        ) : error || !community ? (
          <EmptyState
            title="Community unavailable"
            description={error ?? "Not found"}
            action={
              <Link href="/communities">
                <Button variant="secondary">Browse communities</Button>
              </Link>
            }
          />
        ) : (
          <>
            <article className="rw-fade-up overflow-hidden rounded-[var(--rw-radius-lg)] border border-[var(--rw-border)] bg-[var(--rw-bg-elevated)]">
              <p className="border-b border-[var(--rw-border)] px-5 py-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--rw-accent)] sm:px-6">
                Community
              </p>
              <div className="px-5 py-5 sm:px-6">
                <p className="text-sm font-medium text-[var(--rw-ink-muted)]">
                  {sentenceCaseLabel(community.type)} ·{" "}
                  {sentenceCaseLabel(community.privacy)}
                </p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight">
                  {community.name}
                  {community.verified ? (
                    <span className="ml-2 text-sm font-medium text-[var(--rw-accent)]">
                      Verified
                    </span>
                  ) : null}
                </h1>
                {community.membershipCount != null ? (
                  <p className="mt-2 text-sm text-[var(--rw-ink-muted)]">
                    {community.membershipCount} member
                    {community.membershipCount === 1 ? "" : "s"}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-[var(--rw-ink-muted)]">
                    {listings.length > 0
                      ? `${listings.length} listing${listings.length === 1 ? "" : "s"}`
                      : "Estate marketplace"}
                  </p>
                )}
                {community.about?.trim() ? (
                  <p className="mt-4 text-sm leading-6 text-[var(--rw-ink-muted)]">
                    {community.about.trim()}
                  </p>
                ) : null}
              </div>

              <div className="border-t border-[var(--rw-border)] px-5 py-4 sm:px-6">
                {!isMember && !pending ? (
                  <Button
                    variant="primary"
                    disabled={busy}
                    className="w-full sm:w-auto"
                    onClick={() => void onJoin()}
                  >
                    {community.privacy === "PUBLIC"
                      ? "Join community"
                      : "Request to join"}
                  </Button>
                ) : null}
                {pending ? (
                  <p
                    className="rounded-[var(--rw-radius)] border border-[var(--rw-border)] bg-[var(--rw-bg)] px-4 py-3 text-center text-sm text-[var(--rw-ink-muted)]"
                    role="status"
                  >
                    Request pending
                  </p>
                ) : null}
                {isMember ? (
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button
                      variant="primary"
                      disabled={busy}
                      className="w-full sm:flex-1"
                      onClick={() => void onInvite()}
                    >
                      Invite friends
                    </Button>
                    {membershipId ? (
                      <Link
                        href="/account/communities"
                        className="w-full sm:flex-1"
                      >
                        <Button
                          variant="secondary"
                          type="button"
                          className="w-full"
                        >
                          Manage membership
                        </Button>
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </article>

            {inviteCode ? (
              <p
                className="mt-4 rounded-[var(--rw-radius-lg)] border border-[var(--rw-border)] bg-[var(--rw-accent-muted)] px-4 py-3 text-sm"
                role="status"
              >
                Invite code:{" "}
                <strong className="tracking-wider">{inviteCode}</strong>
              </p>
            ) : null}

            <section
              className="mt-8 rounded-[var(--rw-radius-lg)] border border-[var(--rw-border)] bg-[var(--rw-bg-elevated)] p-5 sm:p-6"
              aria-labelledby="comm-listings"
            >
              <h2
                id="comm-listings"
                className="text-lg font-semibold tracking-tight"
              >
                Community listings
              </h2>
              {listingsError ? (
                <EmptyState
                  title="Listings are members-only"
                  description={
                    community.privacy === "PRIVATE"
                      ? "Join this estate community to browse inventory."
                      : listingsError
                  }
                  action={
                    !isMember ? (
                      <Button
                        variant="primary"
                        disabled={busy}
                        onClick={() => void onJoin()}
                      >
                        Request to join
                      </Button>
                    ) : undefined
                  }
                />
              ) : listings.length === 0 ? (
                <p className="mt-4 text-sm text-[var(--rw-ink-muted)]">
                  No listings in this community yet.
                </p>
              ) : (
                <ul className="mt-4 flex flex-wrap gap-3">
                  {listings.map((item) => (
                    <li key={item.id} className="w-[38vw] min-w-[7.5rem] max-w-[10rem] shrink-0 sm:w-[10rem]">
                      <DiscoveryListingCard
                        listing={item}
                        href={listingPdpHref(item.id, `/communities/${slug}`)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
      {toast ? (
        <Toast message={toast} onDismiss={() => setToast(null)} />
      ) : null}
    </main>
  );
}
