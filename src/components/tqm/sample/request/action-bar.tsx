"use client"

import { useState } from "react"
import { Check, Copy, Pencil, RotateCcw, Send, X, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ApiError } from "@/lib/api"
import { availableActions, type Action } from "@/lib/tqm/request-actions"
import { usePermission } from "@/lib/hooks/use-permission"
import { useAuth } from "@/providers/auth-provider"
import { useTqmSampleRequestAction } from "@/hooks/finance/use-tqm-sample-request"
import { statusCode, typeCode, type TqmSampleRequest } from "@/types/finance/tqm-sample-request"
import { ReasonDialog } from "./reason-dialog"

// sendToLab / ship / despatch live in the lab, shipment and despatch sections, not in this bar.
type BarAction = Exclude<Action, "sendToLab" | "ship" | "despatch">
const META: Record<BarAction, { label: string; icon: React.ReactNode; variant?: "default" | "outline" | "destructive" }> = {
  update: { label: "Edit", icon: <Pencil className="mr-1 h-4 w-4" />, variant: "outline" },
  submit: { label: "Submit", icon: <Send className="mr-1 h-4 w-4" /> },
  approve: { label: "Approve", icon: <Check className="mr-1 h-4 w-4" /> },
  reject: { label: "Reject", icon: <X className="mr-1 h-4 w-4" />, variant: "destructive" },
  revise: { label: "Revise", icon: <RotateCcw className="mr-1 h-4 w-4" />, variant: "outline" },
  cancel: { label: "Cancel request", icon: <XCircle className="mr-1 h-4 w-4" />, variant: "destructive" },
  duplicate: { label: "Duplicate", icon: <Copy className="mr-1 h-4 w-4" />, variant: "outline" },
}

/** Buttons are visibility only; the backend re-checks every action. Cancel/revise send the status the UI showed (expected_status). */
export function ActionBar({ request, onEdit, onDuplicated }: { request: TqmSampleRequest; onEdit: () => void; onDuplicated: (id: number) => void }) {
  const { roles, permissions } = usePermission()
  const { user } = useAuth()
  const m = useTqmSampleRequestAction()
  const [dialog, setDialog] = useState<"reject" | "cancel" | "approve" | "revise" | null>(null)

  const actions = availableActions(
    { status: statusCode(request.status), requester: request.requester, type: typeCode(request.type) },
    { userId: user?.userId ?? "", roles, permissions: Array.from(permissions) }
  ).filter((a): a is BarAction => a in META)
  const run = (action: "submit" | "approve" | "reject" | "revise" | "cancel" | "duplicate", reason?: string) =>
    m.mutate(
      { requestId: request.requestId, action, reason, expectedStatus: request.status },
      // On error the dialog stays open so the typed reason survives; 412 closes it (the request is reloaded).
      { onSuccess: (r) => { setDialog(null); if (action === "duplicate") onDuplicated(r.requestId) },
        onError: (e) => { if (e instanceof ApiError && e.statusCode === 412) setDialog(null) } }
    )
  const click = (a: BarAction) => {
    if (a === "update") onEdit()
    else if (a === "reject" || a === "cancel" || a === "approve" || a === "revise") setDialog(a)
    else run(a)
  }
  if (actions.length === 0) return null
  return (
    <>
      <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Request actions">
        {actions.map((a) => (
          <Button key={a} type="button" variant={META[a].variant ?? "default"} disabled={m.isPending} onClick={() => click(a)}>
            {META[a].icon}{META[a].label}
          </Button>
        ))}
      </div>
      <ReasonDialog open={dialog === "reject"} onOpenChange={(o) => !o && setDialog(null)} title="Reject request" label="Reason" required
        isLoading={m.isPending} submitText="Reject" onConfirm={(r) => run("reject", r)} />
      <ReasonDialog open={dialog === "cancel"} onOpenChange={(o) => !o && setDialog(null)} title="Cancel request"
        description="A number already issued is never reused." label="Reason" required isLoading={m.isPending} submitText="Cancel request" onConfirm={(r) => run("cancel", r)} />
      <ReasonDialog open={dialog === "approve"} onOpenChange={(o) => !o && setDialog(null)} title="Approve request" label="Note"
        isLoading={m.isPending} submitText="Approve" onConfirm={(r) => run("approve", r)} />
      <ReasonDialog open={dialog === "revise"} onOpenChange={(o) => !o && setDialog(null)} title="Revise request"
        description="Moves the request back to draft with revision + 1." label="Note" isLoading={m.isPending} submitText="Revise" onConfirm={(r) => run("revise", r)} />
    </>
  )
}
