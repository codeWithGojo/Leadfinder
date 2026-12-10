"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

/** Adds a note to a business; saves the business as a lead first if needed. */
export async function addNoteForBusiness(businessId: string, body: string) {
  let lead = (await api.listSavedLeads()).find((l) => l.businessId === businessId);
  if (!lead) {
    await api.setSaved(businessId, true);
    lead = (await api.listSavedLeads()).find((l) => l.businessId === businessId);
  }
  if (!lead) throw new Error("Could not save lead");
  return api.addLeadNote(lead.id, body);
}

export function NoteModal({ business, onClose, onSaved }: { business: { id: string; name: string } | null; onClose: () => void; onSaved?: () => void }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const close = () => {
    setBody("");
    setErr(null);
    onClose();
  };
  return (
    <Modal
      open={Boolean(business)}
      onClose={close}
      title="Add note"
      description={business ? `Notes are saved to ${business.name}'s lead record.` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={async () => {
              if (!business) return;
              if (body.trim().length < 2) return setErr("Write a note first.");
              setBusy(true);
              try {
                await addNoteForBusiness(business.id, body.trim());
                toast("success", "Note saved", business.name);
                onSaved?.();
                close();
              } catch (e) {
                setErr(e instanceof Error ? e.message : "Failed to save note");
              } finally {
                setBusy(false);
              }
            }}
          >
            Save note
          </Button>
        </>
      }
    >
      <Label htmlFor="note">Note</Label>
      <Textarea id="note" value={body} onChange={(e) => setBody(e.target.value)} placeholder="e.g. Owner prefers WhatsApp. Busy on weekends." aria-invalid={Boolean(err)} />
      {err && <p className="mt-2 text-[13px] text-danger">{err}</p>}
    </Modal>
  );
}
