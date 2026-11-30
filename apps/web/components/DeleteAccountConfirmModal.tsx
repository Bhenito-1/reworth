"use client";

import { Button, Modal } from "@reworth/ui-web";

type Props = {
  open: boolean;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export function DeleteAccountConfirmModal({
  open,
  busy,
  onClose,
  onConfirm,
}: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Delete your account?">
      <p className="text-sm leading-relaxed text-[var(--rw-ink-muted)]">
        Your profile, contact details, and saved addresses will be removed from
        ReWorth. This cannot be undone.
      </p>
      <div className="mt-5 flex flex-row gap-2.5">
        <Button
          type="button"
          variant="soft"
          size="sm"
          className="min-w-0 flex-1 font-medium"
          onClick={onClose}
          disabled={busy}
        >
          Keep my account
        </Button>
        <Button
          type="button"
          variant="danger"
          size="sm"
          className="min-w-0 flex-1 font-medium"
          onClick={onConfirm}
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? "Deleting…" : "Delete my account"}
        </Button>
      </div>
    </Modal>
  );
}