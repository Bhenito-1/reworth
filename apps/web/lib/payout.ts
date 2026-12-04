import { NIGERIAN_BANKS } from "@reworth/shared";
import { apiFetch } from "./api";

export type PayoutBank = { code: string; name: string };

export type PayoutAccountView = {
  bankCode: string;
  bankName: string;
  accountNumberMasked: string;
  accountName?: string;
  firstName: string;
  middleName: string;
  lastName: string;
  verifiedAt: string;
};

export type ResolvePayoutResult = {
  ok: true;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  firstName: string;
  middleName: string;
  lastName: string;
};

export type VerifyPayoutResult = {
  ok: true;
  account: PayoutAccountView;
  warning?: string;
};

/** Offline fallback when GET /sellers/banks fails (Paystack transfer-enabled list). */
export const FALLBACK_BANKS: PayoutBank[] = [...NIGERIAN_BANKS];

export function payoutDisplayName(account: {
  accountName?: string;
  firstName: string;
  middleName: string;
  lastName: string;
}): string {
  const full = account.accountName?.trim();
  if (full) return full;
  return [account.firstName, account.middleName, account.lastName]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}

export async function getPayoutSetup(token: string) {
  return apiFetch<{ account: PayoutAccountView | null }>(
    "/sellers/payout-account",
    { token },
  );
}

export async function listPayoutBanks(token: string) {
  const result = await apiFetch<{ items: PayoutBank[] }>("/sellers/banks", {
    token,
  });
  return result.items.length > 0 ? result.items : [...FALLBACK_BANKS];
}

export async function resolvePayoutAccount(
  token: string,
  body: {
    accountNumber: string;
    bankCode: string;
  },
) {
  return apiFetch<ResolvePayoutResult>("/sellers/payout-account/resolve", {
    method: "POST",
    token,
    body,
  });
}

export async function verifyPayoutAccount(
  token: string,
  body: {
    accountNumber: string;
    bankCode: string;
  },
) {
  return apiFetch<VerifyPayoutResult>("/sellers/payout-account/verify", {
    method: "POST",
    token,
    body,
  });
}
