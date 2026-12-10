"use client";
import { useState } from "react";
import { Button } from "./button";
import { Modal } from "./modal";

export function ConfirmDialog({
  open, onClose, onConfirm, title, body, confirmLabel = "Delete",
}: { open: boolean; onClose: () => void; onConfirm: () => Promise<void> | void; title: string; body: string; confirmLabel?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={body}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try { await onConfirm(); onClose(); } finally { setBusy(false); }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}
