import { useState } from "react";
import { Button } from "./Button";

/** Asks once more before deleting. */
export function DeleteButton({ name, onDelete }: { name: string; onDelete: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!confirming) {
    return (
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Delete ${name}`}
        onClick={() => {
          setConfirming(true);
        }}
      >
        Delete
      </Button>
    );
  }
  return (
    <span className="flex items-center gap-1 max-sm:col-span-2 max-sm:*:flex-1">
      <Button
        variant="danger"
        size="sm"
        busy={busy}
        onClick={async () => {
          setBusy(true);
          await onDelete();
          setBusy(false);
          setConfirming(false);
        }}
      >
        {busy ? "Deleting…" : "Delete for good"}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={() => {
          setConfirming(false);
        }}
      >
        Cancel
      </Button>
    </span>
  );
}
