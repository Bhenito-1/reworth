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

type GoogleAddressPlace = {
  formattedAddress?: string;
  addressComponents?: Array<{ longText: string; types: string[] }>;
  fetchFields: (options: { fields: string[] }) => Promise<void>;
};

type GoogleAddressPrediction = {
  text: { toString: () => string };
  toPlace: () => GoogleAddressPlace;
};

type GooglePlacesLibrary = {
  AutocompleteSessionToken: new () => unknown;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (request: {
      input: string;
      includedRegionCodes: string[];
      includedPrimaryTypes: string[];
      sessionToken: unknown;
    }) => Promise<{ suggestions: Array<{ placePrediction?: GoogleAddressPrediction }> }>;
  };
};

type GooglePlacesWindow = Window & {
  google?: {
    maps: {
      places?: unknown;
      importLibrary: (name: "places") => Promise<unknown>;
    };
  };
};

let googlePlacesLoader: Promise<void> | null = null;

function loadGooglePlaces(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Google Places is unavailable"));
  if ((window as GooglePlacesWindow).google?.maps.importLibrary) return Promise.resolve();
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

function normalizeAddressPart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function areaFromGoogleAddress(
  address: string,
  components: NonNullable<GoogleAddressPlace["addressComponents"]>,
): string {
  const choices = lagosPilotAreaChoices();
  const preferredTypes = [
    "neighborhood",
    "sublocality_level_1",
    "sublocality_level_2",
    "sublocality_level_3",
    "sublocality_level_4",
    "sublocality_level_5",
    "sublocality",
    "postal_town",
    "administrative_area_level_3",
    "locality",
  ];
  const candidates = preferredTypes.flatMap((type) =>
    components
      .filter((component) => component.types.includes(type))
      .map((component) => component.longText),
  );
  for (const candidate of candidates) {
    const normalized = normalizeAddressPart(candidate);
    const match = choices.find((choice) => normalizeAddressPart(choice.label) === normalized);
    if (match) return match.value;
  }

  const normalizedAddress = ` ${normalizeAddressPart(address)} `;
  const addressMatch = choices
    .filter((choice) => normalizeAddressPart(choice.value) !== "other")
    .sort((a, b) => b.label.length - a.label.length)
    .find((choice) => normalizedAddress.includes(` ${normalizeAddressPart(choice.label)} `));
  if (addressMatch) return addressMatch.value;

  const detected = candidates.find((candidate) => {
    const normalized = normalizeAddressPart(candidate);
    return normalized && normalized !== "lagos" && normalized !== "nigeria";
  });
  return detected ?? choices.find((choice) => choice.label.toLowerCase() === "other")?.value ?? "other";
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
  const [verifiedByGoogle, setVerifiedByGoogle] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [addressQuery, setAddressQuery] = useState("");
  const [addressSuggestions, setAddressSuggestions] = useState<GoogleAddressPrediction[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const placesLibraryRef = useRef<GooglePlacesLibrary | null>(null);
  const sessionTokenRef = useRef<unknown>(null);
  const requestIdRef = useRef(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setLine1(me.deliveryAddress?.line1 ?? "");
      setArea(me.deliveryAddress?.community ?? "");
      setVerifiedByGoogle(false);
      setPlacesError(null);
      setAddressQuery("");
      setAddressSuggestions([]);
      sessionTokenRef.current = null;
      setError(null);
    }
  }, [open, me.deliveryAddress]);

  useEffect(() => {
    const query = addressQuery.trim();
    if (!open || query.length < 3) {
      setAddressSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }
    setLoadingSuggestions(true);
    let cancelled = false;
    const requestId = ++requestIdRef.current;
    const timer = window.setTimeout(() => {
      setLoadingSuggestions(true);
      void (async () => {
        await loadGooglePlaces();
        const google = (window as GooglePlacesWindow).google;
        if (!google?.maps.importLibrary) throw new Error("Google Places autocomplete is unavailable");
        const places = placesLibraryRef.current ?? await google.maps.importLibrary("places") as GooglePlacesLibrary;
        placesLibraryRef.current = places;
        sessionTokenRef.current ??= new places.AutocompleteSessionToken();
        const result = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query,
          includedRegionCodes: ["ng"],
          includedPrimaryTypes: ["street_address", "premise", "subpremise", "route"],
          sessionToken: sessionTokenRef.current,
        });
        if (cancelled || requestId !== requestIdRef.current) return;
        setAddressSuggestions(result.suggestions.flatMap((item) => item.placePrediction ? [item.placePrediction] : []));
        setPlacesError(null);
        setLoadingSuggestions(false);
      })().catch((err: unknown) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        setAddressSuggestions([]);
        setPlacesError(err instanceof Error ? err.message : "Address suggestions are unavailable");
        setLoadingSuggestions(false);
      });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [addressQuery, open]);

  async function selectAddress(prediction: GoogleAddressPrediction) {
    setLoadingSuggestions(true);
    setPlacesError(null);
    try {
      const place = prediction.toPlace();
      await place.fetchFields({ fields: ["formattedAddress", "addressComponents"] });
      const address = place.formattedAddress?.trim();
      if (!address) throw new Error("Google did not return a complete address. Choose another suggestion.");
      setLine1(address);
      setAddressQuery("");
      setAddressSuggestions([]);
      setVerifiedByGoogle(true);
      sessionTokenRef.current = null;
      const components = place.addressComponents ?? [];
      setArea(areaFromGoogleAddress(address, components));
    } catch (err) {
      setVerifiedByGoogle(false);
      setPlacesError(err instanceof Error ? err.message : "Could not verify this address");
    } finally {
      setLoadingSuggestions(false);
    }
  }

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
        city: "Lagos",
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
            value={area || undefined}
            onChange={(val) => setArea(val)}
            options={[
              ...pilotChoices.map((item) => ({ value: item.value, label: item.label })),
              ...(area && !pilotChoices.some((item) => item.value === area)
                ? [{ value: area, label: area }]
                : []),
            ]}
          />
        </Form.Item>

        <Form.Item label="Street / building" required>
          <div className="relative z-[1051]">
            <Input
              size="large"
              placeholder="Start typing a street address"
              value={line1}
              disabled={saving}
              autoComplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={loadingSuggestions || addressSuggestions.length > 0}
              aria-controls="delivery-address-suggestions"
              onChange={(e) => {
                setLine1(e.target.value);
                setAddressQuery(e.target.value);
                setAddressSuggestions([]);
                setVerifiedByGoogle(false);
                setPlacesError(null);
              }}
            />
            {loadingSuggestions || addressSuggestions.length > 0 ? (
              <div
                id="delivery-address-suggestions"
                role="listbox"
                aria-label="Google address suggestions"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-[1060] overflow-hidden rounded-2xl border border-[var(--rw-border)] bg-white shadow-[0_16px_40px_rgba(23,42,58,0.2)]"
              >
                {loadingSuggestions && addressSuggestions.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-[var(--rw-ink-muted)]">Searching Google addresses…</p>
                ) : null}
                {!loadingSuggestions && addressSuggestions.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-[var(--rw-ink-muted)]">No matching address. Try adding the area or street name.</p>
                ) : null}
                {addressSuggestions.map((prediction, index) => (
                  <button
                    key={`${prediction.text.toString()}-${index}`}
                    type="button"
                    role="option"
                    aria-selected="false"
                    disabled={loadingSuggestions || saving}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => void selectAddress(prediction)}
                    className="block w-full border-b border-[var(--rw-border)] px-4 py-3 text-left text-sm text-[var(--rw-ink)] last:border-b-0 hover:bg-[var(--rw-bg)] focus-visible:bg-[var(--rw-bg)] focus-visible:outline-none disabled:opacity-60"
                  >
                    <span className="block">{prediction.text.toString()}</span>
                  </button>
                ))}
                <div className="border-t border-[var(--rw-border)] px-4 py-2 text-right text-[10px] font-medium tracking-wide text-[#5f6368]">
                  Powered by Google
                </div>
              </div>
            ) : null}
          </div>
          <Typography.Text type={verifiedByGoogle ? "success" : "secondary"} className="-mt-4 mb-4 block text-xs">
            {verifiedByGoogle ? "Address selected from Google Maps" : loadingSuggestions ? "Searching Google addresses…" : "Type at least 3 characters, then choose an address suggestion"}
          </Typography.Text>
          {placesError ? <Alert type="warning" showIcon message={placesError} className="mb-4 rounded-2xl" /> : null}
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
