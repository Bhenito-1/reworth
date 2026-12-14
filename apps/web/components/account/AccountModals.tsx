"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Tag,
  Typography,
} from "antd";
import {
  CheckCircleFilled,
  CloseOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { apiFetch, ApiError } from "../../lib/api";
import { getAccessToken } from "../../lib/auth";
import {
  lagosPilotAreaChoices,
  type AreaChoice,
} from "../../lib/areas";
import { saveMyDeliveryAddress } from "../../lib/delivery-address";
import { verifyNin } from "../../lib/identity";
import {
  payoutDisplayName,
  resolvePayoutAccount,
  verifyPayoutAccount,
  type PayoutAccountView,
  type PayoutBank,
} from "../../lib/payout";
import type { RegionCity } from "../../lib/region";
import type { MeResponse } from "../../lib/types";

type GooglePlace = {
  formatted_address?: string;
  address_components?: Array<{
    long_name: string;
    types: string[];
  }>;
};

type GooglePlacesWindow = Window & {
  google?: {
    maps: {
      places: {
        Autocomplete: new (
          input: HTMLInputElement,
          options: { componentRestrictions: { country: string }; fields: string[]; types: string[] },
        ) => {
          addListener: (event: string, callback: () => void) => { remove: () => void };
          getPlace: () => GooglePlace;
        };
      };
    };
  };
};

let googlePlacesLoader: Promise<void> | null = null;

function loadGooglePlaces(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Google Places is unavailable"));
  if ((window as GooglePlacesWindow).google?.maps.places) return Promise.resolve();
  if (googlePlacesLoader) return googlePlacesLoader;
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error("Address suggestions are not configured"));
  googlePlacesLoader = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-google-places]");
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Could not load Google address suggestions")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.dataset.googlePlaces = "true";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=places&loading=async`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Google address suggestions"));
    document.head.appendChild(script);
  });
  return googlePlacesLoader;
}

const modalCloseIcon = (
  <span
    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#f4f4f2] text-[#57423a] hover:bg-[#eeeeec]"
  >
    <CloseOutlined style={{ fontSize: 14 }} />
  </span>
);

/* ─── 1. Edit Profile Modal ─────────────────────────────────────────────── */

export function EditProfileModal({
  open,
  me,
  cities,
  city,
  areas,
  displayName,
  community,
  onChangeCity,
  onChangeCommunity,
  onChangeDisplayName,
  onClose,
  onSaved,
}: {
  open: boolean;
  me: MeResponse;
  cities: RegionCity[];
  city: string;
  areas: AreaChoice[];
  displayName: string;
  community: string;
  onChangeCity: (nextCity: string) => void;
  onChangeCommunity: (nextCommunity: string) => void;
  onChangeDisplayName: (nextName: string) => void;
  onClose: () => void;
  onSaved: (updated: MeResponse) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const savedName = (me.profile?.displayName ?? "").trim();
  const savedCommunity = (me.profile?.preferredCommunity ?? "").trim();
  const areaChanged =
    community.trim().length > 0 && community.trim() !== savedCommunity;
  const profileDirty = displayName.trim() !== savedName || areaChanged;

  async function handleSubmit() {
    setError(null);
    const token = getAccessToken();
    if (!token) return;
    if (!profileDirty) {
      onClose();
      return;
    }
    const name = displayName.trim();
    if (!name) {
      setError("Display name is required");
      return;
    }

    setSaving(true);
    try {
      const updated = await apiFetch<MeResponse>("/me", {
        method: "PATCH",
        token,
        body: {
          displayName: name,
          ...(community.trim()
            ? { preferredCommunity: community.trim() }
            : {}),
        },
      });
      onSaved(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Edit Profile"
      footer={null}
      centered
      width={440}
      closeIcon={modalCloseIcon}
      className="rw-account-modal"
      destroyOnHidden={false}
    >
      <div className="flex flex-col gap-4">
        {me.memberReference ? (
          <div className="rounded-2xl bg-[#f4f4f2] px-4 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#57423a]">
              Member ID
            </div>
            <div className="mt-0.5 font-mono text-[14px] lowercase text-[#1a1c1b]">
              {me.memberReference}
            </div>
          </div>
        ) : null}

        <Form layout="vertical" onFinish={() => void handleSubmit()}>
          <Form.Item label="Display name" required>
            <Input
              size="large"
              value={displayName}
              onChange={(e) => onChangeDisplayName(e.target.value)}
              disabled={saving}
              placeholder="Your display name"
            />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="State">
              <Select
                size="large"
                value={city || undefined}
                placeholder="Select state"
                disabled={saving}
                onChange={(val) => {
                  onChangeCity(val);
                  onChangeCommunity("");
                }}
                options={cities.map((c) => ({
                  value: c.key,
                  label: c.displayName || c.key,
                }))}
              />
            </Form.Item>

            <Form.Item label="Preferred area">
              <Select
                size="large"
                showSearch
                optionFilterProp="label"
                value={
                  areas.some((a) => a.value === community)
                    ? community
                    : undefined
                }
                placeholder={city ? "Select area" : "State first"}
                disabled={saving || !city}
                onChange={(val) => onChangeCommunity(val)}
                options={areas.map((area) => ({
                  value: area.value,
                  label: area.label,
                }))}
              />
            </Form.Item>
          </div>

          {error ? (
            <Alert
              type="error"
              showIcon
              message={error}
              className="mb-4 rounded-2xl"
            />
          ) : null}

          <Button
            type="primary"
            htmlType="submit"
            block
            size="large"
            loading={saving}
            disabled={saving || !profileDirty}
            style={{ height: 46, fontWeight: 600 }}
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </Form>
      </div>
    </Modal>
  );
}

/* ─── 2. Identity Verification Modal ────────────────────────────────────── */

export function VerificationModal({
  open,
  me,
  onClose,
  onVerified,
}: {
  open: boolean;
  me: MeResponse;
  onClose: () => void;
  onVerified: () => void;
}) {
  const [nin, setNin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  async function handleVerify() {
    setError(null);
    const token = getAccessToken();
    if (!token || me.verificationLevels.L3_IDENTITY) return;
    const digits = nin.replace(/\D/g, "");
    if (!/^\d{11}$/.test(digits)) {
      setError("Enter your 11-digit NIN.");
      return;
    }
    setBusy(true);
    try {
      const result = await verifyNin(token, digits);
      setNin("");
      if (!result.identityVerifiedBadge) {
        setError("Identity check was not approved.");
        return;
      }
      onVerified();
    } catch (err) {
      setNin("");
      setError(
        err instanceof ApiError ? err.message : "Identity check failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Identity Verification"
      footer={null}
      centered
      width={440}
      closeIcon={modalCloseIcon}
      className="rw-account-modal"
    >
      <div className="flex flex-col gap-4">
        <Space wrap size={8}>
          <Tag
            bordered={false}
            style={{
              borderRadius: 999,
              padding: "4px 12px",
              fontSize: 12,
              fontWeight: 600,
              backgroundColor: me.verificationLevels.L1_PHONE
                ? "#d0e1fc"
                : "#eeeeec",
              color: me.verificationLevels.L1_PHONE ? "#53647a" : "#57423a",
            }}
          >
            L1 Phone{me.verificationLevels.L1_PHONE ? " ✓" : ""}
          </Tag>
          <Tag
            bordered={false}
            style={{
              borderRadius: 999,
              padding: "4px 12px",
              fontSize: 12,
              fontWeight: 600,
              backgroundColor: me.verificationLevels.L2_EMAIL
                ? "#d0e1fc"
                : "#eeeeec",
              color: me.verificationLevels.L2_EMAIL ? "#53647a" : "#57423a",
            }}
          >
            L2 Email{me.verificationLevels.L2_EMAIL ? " ✓" : ""}
          </Tag>
          <Tag
            bordered={false}
            style={{
              borderRadius: 999,
              padding: "4px 12px",
              fontSize: 12,
              fontWeight: 600,
              backgroundColor: me.verificationLevels.L3_IDENTITY
                ? "#ffdcc4"
                : "#eeeeec",
              color: me.verificationLevels.L3_IDENTITY ? "#2f1400" : "#57423a",
            }}
          >
            {me.identityVerifiedBadge ? "L3 Identity Verified ✓" : "L3 Identity"}
          </Tag>
        </Space>

        {me.verificationLevels.L3_IDENTITY ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 rounded-2xl bg-[#f4f4f2] p-4">
              <CheckCircleFilled style={{ fontSize: 22, color: "#9e3d0c" }} />
              <div>
                <div className="text-[14px] font-semibold text-[#1a1c1b]">
                  Your NIN is verified
                </div>
                <div className="text-[12px] text-[#57423a]">
                  You are an L3 verified member on ReWorth.
                </div>
              </div>
            </div>
            <Button
              type="primary"
              block
              size="large"
              onClick={onClose}
              style={{ height: 46, backgroundColor: "#4f6076" }}
            >
              Done
            </Button>
          </div>
        ) : (
          <Form layout="vertical" onFinish={() => void handleVerify()}>
            <Form.Item
              label="National Identification Number (NIN)"
              extra={
                <span className="text-[12px] text-[#57423a]">
                  11 digits. ReWorth keeps a hash of this number, not the number
                  itself.
                </span>
              }
            >
              <Input.Password
                size="large"
                inputMode="numeric"
                autoComplete="off"
                maxLength={11}
                placeholder="Enter 11-digit NIN"
                value={nin}
                disabled={busy}
                onChange={(e) =>
                  setNin(e.target.value.replace(/\D/g, "").slice(0, 11))
                }
              />
            </Form.Item>

            {error ? (
              <Alert
                type="error"
                showIcon
                message={error}
                className="mb-4 rounded-2xl"
              />
            ) : null}

            <Button
              type="primary"
              htmlType="submit"
              block
              size="large"
              loading={busy}
              disabled={busy || nin.length !== 11}
              icon={<SafetyCertificateOutlined />}
              style={{ height: 46, fontWeight: 600 }}
            >
              {busy ? "Checking…" : "Verify identity"}
            </Button>
          </Form>
        )}
      </div>
    </Modal>
  );
}

/* ─── 3. Delivery Address Modal ─────────────────────────────────────────── */

export function DeliveryAddressModal({
  open,
  me,
  onClose,
  onSaved,
}: {
  open: boolean;
  me: MeResponse;
  onClose: () => void;
  onSaved: (updated: MeResponse) => void;
}) {
  const [line1, setLine1] = useState(me.deliveryAddress?.line1 ?? "");
  const [area, setArea] = useState(me.deliveryAddress?.community ?? "");
  const [city, setCity] = useState(me.deliveryAddress?.city || "Lagos");
  const [verifiedByGoogle, setVerifiedByGoogle] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const streetInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setLine1(me.deliveryAddress?.line1 ?? "");
      setArea(me.deliveryAddress?.community ?? "");
      setCity(me.deliveryAddress?.city || "Lagos");
      setVerifiedByGoogle(false);
      setPlacesError(null);
      setError(null);
    }
  }, [open, me.deliveryAddress]);

  useEffect(() => {
    if (!open || !streetInputRef.current) return;
    let cancelled = false;
    let listener: { remove: () => void } | undefined;
    void loadGooglePlaces()
      .then(() => {
        const google = (window as GooglePlacesWindow).google;
        if (cancelled || !streetInputRef.current || !google) return;
        const autocomplete = new google.maps.places.Autocomplete(
          streetInputRef.current,
          { componentRestrictions: { country: "ng" }, fields: ["formatted_address", "address_components"], types: ["address"] },
        );
        listener = autocomplete.addListener("place_changed", () => {
          const place = autocomplete.getPlace();
          if (!place.formatted_address) {
            setVerifiedByGoogle(false);
            setPlacesError("Choose a complete address from the suggestions.");
            return;
          }
          setLine1(place.formatted_address);
          setVerifiedByGoogle(true);
          setPlacesError(null);
          const components = place.address_components ?? [];
          const suburb = components.find((item) => item.types.some((type) => ["sublocality_level_1", "sublocality", "neighborhood"].includes(type)))?.long_name;
          if (suburb) {
            const matchingArea = lagosPilotAreaChoices().find(
              (choice) => choice.value.toLowerCase() === suburb.toLowerCase() || choice.label.toLowerCase() === suburb.toLowerCase(),
            );
            if (matchingArea) setArea(matchingArea.value);
          }
          const locality = components.find((item) => item.types.includes("locality"))?.long_name;
          if (locality) setCity(locality);
        });
      })
      .catch((err: unknown) => {
        if (!cancelled) setPlacesError(err instanceof Error ? err.message : "Address suggestions are unavailable");
      });
    return () => {
      cancelled = true;
      listener?.remove();
    };
  }, [open]);

  const savedLine1 = (me.deliveryAddress?.line1 ?? "").trim();
  const savedArea = (me.deliveryAddress?.community ?? "").trim();
  const dirty =
    line1.trim() !== savedLine1 || area.trim() !== savedArea;

  const pilotChoices = lagosPilotAreaChoices();

  async function handleSubmit() {
    setError(null);
    const token = getAccessToken();
    if (!token) return;
    if (!dirty) {
      onClose();
      return;
    }
    if (!line1.trim() || !area.trim()) {
      setError("Street and area are required");
      return;
    }
    if (!verifiedByGoogle) {
      setError("Choose a verified address from Google suggestions before saving");
      return;
    }
    setSaving(true);
    try {
      const saved = await saveMyDeliveryAddress(token, {
        line1: line1.trim(),
        city: city || "Lagos",
        community: area.trim(),
      });
      onSaved({ ...me, deliveryAddress: saved });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save address",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Delivery Address"
      footer={null}
      centered
      width={440}
      closeIcon={modalCloseIcon}
      className="rw-account-modal"
    >
      <Form layout="vertical" onFinish={() => void handleSubmit()}>
        <Form.Item label="Area" required>
          <Select
            size="large"
            showSearch
            optionFilterProp="label"
            placeholder="Select an area"
            disabled={saving}
            value={
              pilotChoices.some((a) => a.value === area) ? area : undefined
            }
            onChange={(val) => setArea(val)}
            options={pilotChoices.map((item) => ({
              value: item.value,
              label: item.label,
            }))}
          />
        </Form.Item>

        <Form.Item label="Street / building" required>
          <Input
            size="large"
            placeholder="e.g. 14 Bode Thomas Street"
            value={line1}
            disabled={saving}
            ref={streetInputRef}
            onChange={(e) => {
              setLine1(e.target.value);
              setVerifiedByGoogle(false);
            }}
          />
          <Typography.Text type={verifiedByGoogle ? "success" : "secondary"} className="-mt-4 mb-4 block text-xs">
            {verifiedByGoogle ? "Address selected from Google Maps" : "Start typing and select a Google Maps suggestion"}
          </Typography.Text>
          {placesError ? <Alert type="warning" showIcon message={placesError} className="mb-4 rounded-2xl" /> : null}
        </Form.Item>

        <Form.Item label="City">
          <Select
            size="large"
            value={city}
            disabled={saving}
            onChange={(val) => setCity(val)}
            options={[{ value: "Lagos", label: "Lagos" }]}
          />
        </Form.Item>

        {error ? (
          <Alert
            type="error"
            showIcon
            message={error}
            className="mb-4 rounded-2xl"
          />
        ) : null}

        <Button
          type="primary"
          htmlType="submit"
          block
          size="large"
          loading={saving}
          disabled={saving || !dirty}
          style={{ height: 46, fontWeight: 600 }}
        >
          {saving ? "Saving…" : "Save delivery address"}
        </Button>
      </Form>
    </Modal>
  );
}

/* ─── 4. Payout Bank Account Modal ──────────────────────────────────────── */

export function BankDetailsModal({
  open,
  payout,
  banks,
  onClose,
  onSaved,
}: {
  open: boolean;
  payout: PayoutAccountView | null;
  banks: PayoutBank[];
  onClose: () => void;
  onSaved: (account: PayoutAccountView, warning?: string) => void;
}) {
  const [editing, setEditing] = useState(!payout);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [resolvedName, setResolvedName] = useState("");
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resolveGenRef = useRef(0);

  useEffect(() => {
    if (open) {
      setEditing(!payout);
      setBankCode("");
      setAccountNumber("");
      setResolvedName("");
      setError(null);
      setResolving(false);
      setSaving(false);
    }
  }, [open, payout]);

  const runResolve = useCallback(
    async (nextBankCode: string, nextAccountNumber: string) => {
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
    },
    [],
  );

  useEffect(() => {
    resolveGenRef.current += 1;
    setResolvedName("");
    setError(null);
    setResolving(false);

    if (!editing || !bankCode || !/^\d{10}$/.test(accountNumber)) {
      return;
    }
    void runResolve(bankCode, accountNumber);
  }, [editing, bankCode, accountNumber, runResolve]);

  const canRetryResolve =
    Boolean(error) &&
    Boolean(bankCode) &&
    /^\d{10}$/.test(accountNumber) &&
    !resolving &&
    !saving;

  async function handleSaveBank() {
    if (saving || resolving) return;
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
      setEditing(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save the account",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Payout Bank Account"
      footer={null}
      centered
      width={440}
      closeIcon={modalCloseIcon}
      className="rw-account-modal"
    >
      {payout && !editing ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 rounded-2xl bg-[#f4f4f2] p-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#57423a]">
                Name on account
              </div>
              <div className="mt-0.5 text-[14px] font-semibold text-[#1a1c1b]">
                {payoutDisplayName(payout)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#57423a]">
                Bank
              </div>
              <div className="mt-0.5 text-[14px] text-[#1a1c1b]">
                {payout.bankName}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#57423a]">
                Account number
              </div>
              <div className="mt-0.5 text-[14px] tabular-nums text-[#1a1c1b]">
                {payout.accountNumberMasked}
              </div>
            </div>
          </div>

          <div className="flex gap-2.5">
            <Button
              type="default"
              size="large"
              onClick={() => setEditing(true)}
              className="flex-1"
              style={{ height: 46, fontWeight: 600 }}
            >
              Change bank
            </Button>
            <Button
              type="primary"
              size="large"
              onClick={onClose}
              className="flex-1"
              style={{
                height: 46,
                fontWeight: 600,
                backgroundColor: "#4f6076",
                boxShadow: "none",
              }}
            >
              Done
            </Button>
          </div>
        </div>
      ) : (
        <Form layout="vertical" onFinish={() => void handleSaveBank()}>
          <Form.Item label="Bank name" required>
            <Select
              size="large"
              showSearch
              optionFilterProp="label"
              placeholder="Select a bank"
              value={bankCode || undefined}
              disabled={saving}
              onChange={(val) => setBankCode(val)}
              options={banks.map((b) => ({ value: b.code, label: b.name }))}
            />
          </Form.Item>

          <Form.Item label="Account number" required>
            <Input
              size="large"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit NUBAN account number"
              value={accountNumber}
              disabled={saving}
              onChange={(e) =>
                setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
              }
            />
          </Form.Item>

          <Form.Item
            label="Name on account"
            extra={
              <span className="text-[12px] text-[#57423a]">
                {resolving
                  ? "Checking your account details with the bank…"
                  : resolvedName
                    ? "Verified from your bank account"
                    : "Enter your bank and 10-digit account number above"}
              </span>
            }
          >
            <Input
              size="large"
              readOnly
              value={resolvedName}
              placeholder={
                resolving
                  ? "Verifying account…"
                  : "Filled automatically from bank verification"
              }
            />
          </Form.Item>

          {error ? (
            <div className="mb-4 flex flex-col gap-2">
              <Alert
                type="error"
                showIcon
                message={error}
                className="rounded-2xl"
              />
              {canRetryResolve ? (
                <Button
                  type="link"
                  size="small"
                  onClick={() => void runResolve(bankCode, accountNumber)}
                  className="self-start px-0"
                >
                  Retry verification
                </Button>
              ) : null}
            </div>
          ) : null}

          <div className="flex gap-2.5">
            {payout ? (
              <Button
                type="default"
                size="large"
                onClick={() => setEditing(false)}
                disabled={saving}
                className="flex-1"
                style={{ height: 46, fontWeight: 600 }}
              >
                Cancel
              </Button>
            ) : null}
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              loading={saving || resolving}
              disabled={saving || resolving}
              className="flex-1"
              style={{ height: 46, fontWeight: 600 }}
            >
              {saving
                ? "Saving…"
                : resolving
                  ? "Verifying…"
                  : "Save bank details"}
            </Button>
          </div>
        </Form>
      )}
    </Modal>
  );
}

/* ─── 5. Delete Account Confirmation Modal ──────────────────────────────── */

export function AccountDeleteModal({
  open,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={open}
      onCancel={() => {
        if (!busy) onClose();
      }}
      title="Delete your account?"
      footer={null}
      centered
      width={420}
      closeIcon={modalCloseIcon}
      className="rw-account-modal"
    >
      <Typography.Paragraph className="text-[14px] leading-relaxed text-[#57423a]">
        Your profile, contact details, and saved addresses will be removed from
        ReWorth. This cannot be undone.
      </Typography.Paragraph>

      <div className="mt-5 flex gap-2.5">
        <Button
          size="large"
          onClick={onClose}
          disabled={busy}
          className="flex-1"
          style={{ height: 44, fontWeight: 600 }}
        >
          Keep my account
        </Button>
        <Button
          type="primary"
          danger
          size="large"
          onClick={onConfirm}
          loading={busy}
          disabled={busy}
          className="flex-1"
          style={{ height: 44, fontWeight: 600, boxShadow: "none" }}
        >
          {busy ? "Deleting…" : "Delete my account"}
        </Button>
      </div>
    </Modal>
  );
}
