"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { PlanItemCombobox } from "@/components/ppc/comboboxes"

import type { MlrEntry } from "@/types/ppc/mlr-match"
import { usePinMlrEntry } from "@/hooks/ppc/use-mlr-match"

interface MlrPinDialogProps {
  entry: MlrEntry | null
  onOpenChange: (open: boolean) => void
}

/** Month (YYYY-MM) of an ISO date, used to narrow the plan item picker. */
function monthOf(date: string): string | undefined {
  return /^\d{4}-\d{2}/.test(date) ? date.slice(0, 7) : undefined
}

export function MlrPinDialog({ entry, onOpenChange }: MlrPinDialogProps) {
  // Re-mounted per entry (key) so the picked plan item never leaks between rows.
  return (
    <Dialog open={!!entry} onOpenChange={onOpenChange}>
      {entry && <MlrPinDialogBody key={entry.sysId} entry={entry} onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function MlrPinDialogBody({ entry, onClose }: { entry: MlrEntry; onClose: () => void }) {
  const [planItemId, setPlanItemId] = useState<number | undefined>(entry.planItemId)
  const pin = usePinMlrEntry()

  const handleConfirm = () => {
    if (!planItemId) return
    pin.mutate({ sysId: entry.sysId, planItemId }, { onSuccess: onClose })
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Pin MLR entry to a plan item</DialogTitle>
        <DialogDescription>
          {entry.transNo} on {entry.machineNo}, {entry.itemCode}. A pinned entry is never changed by the
          matcher until you unpin it.
        </DialogDescription>
      </DialogHeader>

      <PlanItemCombobox
        value={planItemId}
        onChange={(id) => setPlanItemId(id)}
        month={monthOf(entry.date)}
        placeholder="Select the plan item this MLR belongs to…"
      />

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={pin.isPending}>
          Cancel
        </Button>
        <Button onClick={handleConfirm} disabled={!planItemId || pin.isPending}>
          {pin.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Pin
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
