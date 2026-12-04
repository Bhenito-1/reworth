"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Button, Input } from "@reworth/ui-web";
import { ApiError } from "../lib/api";
import { getAccessToken } from "../lib/auth";
import {
  payoutDisplayName,
  resolvePayoutAccount,
  verifyPayoutAccount,
  type PayoutAccountView,
  type PayoutBank,
} from "../lib/payout";

export interface BankAccountFormProps {
  banks: PayoutBank[];
  layout?: "card" | "wizard";
  disabled?: boolean;
  submitLabel?: string;
  onSaved: (account: PayoutAccountView, warning?: string) => void;
  onCancel?: () => void;
  cancelLabel?: string;
  onBack?: () => void;
  backLabel?: string;
}

export function BankAccountForm({
  banks,
  layout = "card",
  disabled = false,
  submitLabel = "Save account",
  onSaved,
  onCancel,
  cancelLabel = "Cancel",
  onBack,
  backLabel = "Back",
}: BankAccountFormProps) {
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [resolvedName, setResolvedName] = useState("");
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resolveGenRef = useRef(0);

  const runResolve = useCallback(async (nextBankCode: string, nextAccountNumber: string) => {
    const token = getAccessToken();
    if (!token) {
      setError("Sign in again to verify your bank account.");
      return;
    }
    const gen = ++resolveGenRef.current;
    setResolving(true);
    setError(null);
    setResolvedName("");
    try {
      const result = await resolvePayoutAccount(token, {
        bankCode: nextBankCode,
        accountNumber: nextAccountNumber,
      });
      if (gen !== resolveGenRef.current) return;
      setResolvedName(result.accountName);
    } catch (err) {
      if (gen !== resolveGenRef.current) return;
      setResolvedName("");
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not verify this account. Check the bank and account number, then try again.",
      );
    } finally {
      if (gen === resolveGenRef.current) {
        setResolving(false);
      }
    }
  }, []);

  useEffect(() => {
    resolveGenRef.current += 1;
    setResolvedName("");
    setError(null);
    setResolving(false);

    if (!bankCode || !/^\d{10}$/.test(accountNumber)) {
      return;
    }
    void runResolve(bankCode, accountNumber);
  }, [bankCode, accountNumber, runResolve]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (disabled || saving || resolving) return;
    setError(null);

    if (!bankCode) {
      setError("Choose your bank.");
      return;
    }
    if (!/^\d{10}$/.test(accountNumber)) {
      setError("Enter a 10-digit account number.");
      return;
    }

    const token = getAccessToken();
    if (!token) {
      setError("Sign in again to save your bank account.");
      return;
    }

    setSaving(true);
    try {
      const result = await verifyPayoutAccount(token, {
        accountNumber,
        bankCode,
      });
      setResolvedName(payoutDisplayName(result.account));
      onSaved(result.account, result.warning);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save the account",
      );
    } finally {
      setSaving(false);
    }
  }

  const busy = disabled || saving;
  const canRetryResolve =
    Boolean(error) &&
    Boolean(bankCode) &&
    /^\d{10}$/.test(accountNumber) &&
    !resolving &&
    !busy;

  const fields = (
    <div className="flex flex-col gap-5">
      <label className="block text-sm font-medium">
        Bank name
        <select
          value={bankCode}
          onChange={(e) => setBankCode(e.target.value)}
          disabled={busy}
          className="mt-2 w-full rounded-[var(--rw-radius)] border border-[var(--rw-border)] bg-[var(--rw-bg)] px-3 py-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--rw-accent)]"
        >
          <option value="">Select a bank</option>
          {banks.map((bank) => (
            <option key={bank.code} value={bank.code}>
              {bank.name}
            </option>
          ))}
        </select>
      </label>

      <Input
        label="Account number"
        inputMode="numeric"
        value={accountNumber}
        maxLength={10}
        disabled={busy}
        onChange={(e) =>
          setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
        }
      />

      <Input
        label="Name on account"
        value={resolvedName}
        readOnly
        placeholder={
          resolving
            ? "Verifying account…"
            : "Filled automatically from bank verification"
        }
        hint={
          resolving
            ? "Checking your account details with the bank…"
            : resolvedName
              ? "Verified from your bank account"
              : "Enter your bank and 10-digit account number above"
        }
        className="!bg-[var(--rw-bg)] text-[var(--rw-ink)] cursor-default"
      />
    </div>
  );

  const errorBlock = error ? (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <p className="text-sm text-[var(--rw-error)]" role="alert">
        {error}
      </p>
      {canRetryResolve ? (
        <button
          type="button"
          className="text-sm font-medium text-[var(--rw-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--rw-accent)]"
          onClick={() => void runResolve(bankCode, accountNumber)}
        >
          Retry verification
        </button>
      ) : null}
    </div>
  ) : null;

  if (layout === "wizard") {
    return (
      <form onSubmit={onSubmit} noValidate>
        <div className="mt-8 rounded-[var(--rw-radius-lg)] border border-[var(--rw-border)] bg-[var(--rw-bg-elevated)] p-5 sm:p-6">
          {fields}
          {onCancel ? (
            <button
              type="button"
              className="mt-5 text-sm font-medium text-[var(--rw-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--rw-accent)]"
              onClick={onCancel}
              disabled={busy}
            >
              {cancelLabel}
            </button>
          ) : null}
        </div>
        {errorBlock}
        <div className="mt-10 flex gap-3">
          {onBack ? (
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={onBack}
              disabled={busy}
            >
              {backLabel}
            </Button>
          ) : null}
          <Button
            type="submit"
            variant="primary"
            className="flex-1"
            disabled={busy || resolving}
            aria-busy={busy || resolving}
          >
            {saving ? "Saving…" : resolving ? "Verifying…" : submitLabel}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col rounded-[var(--rw-radius-lg)] border border-[var(--rw-border)] bg-[var(--rw-bg-elevated)] p-6"
      noValidate
    >
      {fields}
      {errorBlock}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="min-w-[8.5rem] px-4 font-medium shadow-[0_1px_2px_rgba(15,12,8,0.08)]"
          disabled={busy || resolving}
          aria-busy={busy || resolving}
        >
          {saving ? "Saving…" : resolving ? "Verifying…" : submitLabel}
        </Button>
        {onCancel ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
