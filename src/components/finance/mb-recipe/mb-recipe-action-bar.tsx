"use client"

// MbRecipeActionBar — status-gated workflow transition buttons for an MB Head.
//
// 🔴 USER DECISION 2026-08-26 — the workflow was SIMPLIFIED to
//   DRAFT (editable) → SUBMITTED (not editable) → APPROVED (locked)
// From SUBMITTED the only actions are Approve and Reject. Once APPROVED/locked the
// only action is Request Unlock.
//
// Two buttons were REMOVED from this bar as part of that decision:
//   - Revoke     — turning a recipe on or off is an admin concern served by the
//                  active flag, so a terminal REVOKED status is not needed.
//   - Un-approve — a locked recipe is reopened through Request Unlock instead.
//
// ⛔ The REVOKED and UN_APPROVED statuses were ⛔ NOT removed anywhere. Production
// already holds rows in both, and this bar must keep RENDERING them without crashing —
// it simply offers them no action for most users. That is why the guard below still
// lists those statuses and why the component returns null for them rather than
// throwing, UNLESS the exception below applies.
//
// 🔴 USER DECISION 2026-08-31 — REVOKED is no longer an unconditional dead end. A
// NEW, DEDICATED permission (finance.mb.head.unrevoke), granted ONLY to Super Admin
// via IAM migration 000091, gates a genuine REVOKED → DRAFT "Unrevoke" transition —
// an exit-only edge mirroring the UN_APPROVED → APPROVED precedent (nothing can ever
// re-enter REVOKED; Revoke itself stays removed as a feature). A holder of that
// permission sees an "Unrevoke" button on a REVOKED row; everyone else still sees
// nothing, exactly as before.
//
// ⛔ The backend RPCs RevokeMBHead / UnApproveMBHead still exist (removing an RPC is a
// breaking proto change); they now refuse with a 410 BaseResponse. The hooks and API
// helpers are likewise still exported — only the buttons here are gone.
//
// 🔴 USER DECISION 2026-08-26 — "OPSI A", a SECOND change on the same day. The VALIDATE
// button was removed too, from BOTH places it appeared (the boughtout DRAFT shortcut and
// the APPROVED step), and MB Produk generation moved onto Approve.
//
// ⚠ Validate could ⛔ NOT simply be deleted on the backend. ListValidated() filters
// WHERE mbh_entry_status = 'VALIDATED', and TWO engines read it — MB Push to Head and
// Trigger MB Batch. A workflow ending at APPROVED would leave both empty forever and stop
// MB costing. So VALIDATED stays a live status: pressing APPROVE now drives the backend's
// ValidateHandler and lands the recipe DIRECTLY in VALIDATED, doing all of Validate's work
// (freeze the 8 params, bump the version, composition-sum gate, composition snapshot, MB
// product auto-gen, lock). Only the BUTTON is gone; the ValidateMBHead RPC still works.
//
// ⚠ BOUGHTOUT recipes: they used to jump DRAFT → VALIDATED through this button. With the
// button gone they travel Submit → Approve like everything else, and the backend widened
// its state map (SUBMITTED → VALIDATED) plus its Validate origin gate so that journey
// completes. ⛔ They are NOT stranded — see the boughtout cases in
// mb_head_approve_lands_validated_test.go and state_machine_test.go.
//
// ⛔ useValidateMBHead is deliberately still DEFINED and EXPORTED from
// hooks/finance/use-mb-head.ts (~:250): the ValidateMBHead RPC is alive and other callers
// may use it. What is gone is this bar's use of it — the hook is ⛔ no longer imported
// here, and the import list below is the proof.
import { useState } from "react"
import { Loader2, Unlock } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { usePermissionContext } from "@/providers/permission-provider"
import { ReasonDialog } from "@/components/finance/cost-product-request/transition-dialogs"
import {
  useSubmitMBHead,
  useApproveMBHead,
  useRejectMBHead,
  useReturnMBHeadToDraft,
  useUnrevokeMBHead,
  useRequestUnlockMBHead,
  useGrantUnlockMBHead,
  useRejectUnlockMBHead,
} from "@/hooks/finance/use-mb-head"
import { isSupersedeConfirmationRequiredError } from "@/services/finance/mb-head-api"
import { MbSupersedeConfirmDialog } from "@/components/finance/mb-recipe/mb-supersede-confirm-dialog"
import { exceedsMbCompositionTotal } from "@/lib/finance/mb-composition-total"
import type { MBHead, MBHeadEntryStatus } from "@/types/finance/mb-head"

interface Props {
  mbHead: MBHead
  // [R22] Non-carrier composition total (see mb-composition-total.ts), supplied
  // by the parent (MbRecipeDetailClient), which already fetches compositions for
  // MbCompositionTab — this bar deliberately does NOT fetch its own copy, so it
  // stays a pure presentational/status-gated component with no query dependency.
  // Omitted (undefined) is treated as "not over 100%" — the same as before this
  // gate existed — so callers that don't pass it (e.g. existing tests) are
  // unaffected.
  compositionTotalPct?: number
}

export function MbRecipeActionBar({ mbHead, compositionTotalPct }: Props) {
  const status = mbHead.entryStatus as MBHeadEntryStatus
  // 2026-08-26: ~~"unapprove" | "revoke" |~~ dropped along with their buttons.
  // 2026-08-31: "unrevoke" added back — see the REVOKED → DRAFT exception above.
  const [reasonDialog, setReasonDialog] = useState<
    "reject" | "return-to-draft" | "unrevoke" | "request-unlock" | "reject-unlock" | null
  >(null)

  const [supersedeOpen, setSupersedeOpen] = useState(false)

  const { hasPermission } = usePermissionContext()
  const canRejectPerm = hasPermission("finance.mb.head.reject")
  // K-30 (option A): Return to Draft reuses the existing submit permission — it hands the
  // MB Head back to whoever submits it. Deliberately NOT finance.mb.head.reject and NOT a new code.
  const canSubmitPerm = hasPermission("finance.mb.head.submit")
  // Approve maps to its own code (SubmitMBHead / ApproveMBHead in auth_interceptor.go),
  // so a drafter never sees an Approve button the backend would reject with 403.
  const canApprovePerm = hasPermission("finance.mb.head.approve")
  // P10 (REVISED): the unlock RPCs no longer share ONE code. The user decided that a
  // requester must not be able to approve their own request, so the backend split the
  // interceptor mapping (auth_interceptor.go):
  //   RequestUnlockMBHead                     → "finance.mb.recipe.unlockrequest"  (ASK)
  //   GrantUnlockMBHead / RejectUnlockMBHead  → "finance.mb.recipe.unlock"         (DECIDE)
  // ⚠ The request code is spelled `unlockrequest` — ONE segment, no dot and no underscore
  // between "unlock" and "request". A 5-segment code is rejected by the DB CHECK constraint.
  // ⛔ Do NOT add a "is this my own request?" check anywhere: the user explicitly wants a
  // holder of the DECIDE code who requested it themselves to be able to approve it directly.
  // The permission split alone produces the requested behaviour; an identity comparison would
  // violate that decision, and the backend deliberately has none either.
  const canRequestUnlockPerm = hasPermission("finance.mb.recipe.unlockrequest")
  const canDecideUnlockPerm = hasPermission("finance.mb.recipe.unlock")
  // 2026-08-31: NEW, DEDICATED permission — deliberately NOT reused from any other
  // MB Head code. Granted only to SUPER_ADMIN (IAM migration 000091).
  const canUnrevokePerm = hasPermission("finance.mb.head.unrevoke")

  const submitM = useSubmitMBHead()
  const approveM = useApproveMBHead()
  const rejectM = useRejectMBHead()
  const returnToDraftM = useReturnMBHeadToDraft()
  const unrevokeM = useUnrevokeMBHead()
  const requestUnlockM = useRequestUnlockMBHead()
  const grantUnlockM = useGrantUnlockMBHead()
  const rejectUnlockM = useRejectUnlockMBHead()

  const canSubmit = status === "DRAFT" && canSubmitPerm

  // [R22] Block Submit in the UI when the composition total exceeds 100%. This is
  // a UI-side early warning, not a relaxation or replacement of the backend rule
  // ([G.5] EnforceHeadSum, sum_rule.go): that rule requires the non-carrier total
  // to equal 100% (within tolerance) and is enforced server-side, currently gated
  // behind MB_COMPOSITION_SUM_ENFORCED. This gate deliberately only fires on
  // "exceeds 100%" per R22's scope — it does not block an under-100% total, since
  // widening it to "must equal 100%" client-side would be a product decision, not
  // a bug fix (see R22 report).
  const submitBlockedByTotal = canSubmit && exceedsMbCompositionTotal(compositionTotalPct ?? 0)
  // 2026-08-26 (Opsi A): ~~canValidateDirect~~ (DRAFT + boughtout) and ~~canValidate~~
  // (APPROVED) are GONE along with the Validate button. A boughtout recipe now reaches
  // VALIDATED through Submit → Approve, exactly like an own-production one.
  //
  // UN_APPROVED is kept as an Approve origin on purpose: nothing can ENTER that status
  // any more (2026-08-26), but legacy rows already sitting there must keep their way out.
  //
  // ⚠ APPROVED is deliberately NOT added here. Removing the Validate button leaves a
  // legacy row parked in APPROVED with no forward action on this screen (Request Unlock
  // only) — the backend ValidateMBHead RPC still moves it, but nothing in the UI calls it.
  // Offering Approve on APPROVED would work technically (the backend accepts that origin),
  // but it is a NEW affordance, not part of the "remove the Validate button" decision, so
  // it is left for the user to decide rather than invented here.
  const canApprove = (status === "SUBMITTED" || status === "UN_APPROVED") && canApprovePerm
  // 2026-08-26: ~~canUnApprove~~ and ~~canRevoke~~ removed — both features are gone.
  // K-2/K-25: Reject is only offered from SUBMITTED, and only to holders of
  // finance.mb.head.reject.
  const canReject = status === "SUBMITTED" && canRejectPerm
  // K-29/K-30: a REJECTED MB Head can be sent back to DRAFT, gated on finance.mb.head.submit.
  const canReturnToDraft = status === "REJECTED" && canSubmitPerm
  // 2026-08-31: a REVOKED MB Head can be sent back to DRAFT, gated on the new
  // finance.mb.head.unrevoke permission (Super Admin only) — see the top-of-file note.
  const canUnrevoke = status === "REVOKED" && canUnrevokePerm
  // P10: only the two states the backend locks on entry can park for an unlock
  // (domain canRequestUnlock: APPROVED, VALIDATED).
  const canRequestUnlock = (status === "APPROVED" || status === "VALIDATED") && canRequestUnlockPerm
  // P10: the decision pair is offered only while a request is actually parked, and only to
  // holders of the DECIDE code.
  const canDecideUnlock = status === "UNLOCK_REQUESTED" && canDecideUnlockPerm

  if (
    !canSubmit &&
    !canApprove &&
    !canReject &&
    !canReturnToDraft &&
    !canUnrevoke &&
    !canRequestUnlock &&
    !canDecideUnlock
  ) {
    return null
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-2">
      {canSubmit && (
        <Button
          size="sm"
          disabled={submitM.isPending || submitBlockedByTotal}
          onClick={() => submitM.mutate(mbHead.mbhId)}
        >
          {submitM.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Submit
        </Button>
      )}
      {canApprove && (
        <Button size="sm" disabled={approveM.isPending} onClick={() =>
            approveM.mutate(mbHead.mbhId, {
              onError: (err) => {
                if (isSupersedeConfirmationRequiredError(err)) setSupersedeOpen(true)
              },
            })
          }
        >
          {approveM.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Approve
        </Button>
      )}
      {canReject && (
        <Button size="sm" variant="destructive" onClick={() => setReasonDialog("reject")}>
          Reject
        </Button>
      )}
      {canReturnToDraft && (
        <Button size="sm" variant="outline" onClick={() => setReasonDialog("return-to-draft")}>
          Return to Draft
        </Button>
      )}
      {canUnrevoke && (
        <Button size="sm" variant="outline" onClick={() => setReasonDialog("unrevoke")}>
          Unrevoke
        </Button>
      )}
      {canRequestUnlock && (
        <Button size="sm" variant="outline" onClick={() => setReasonDialog("request-unlock")}>
          <Unlock className="mr-2 h-4 w-4" />
          Request Unlock
        </Button>
      )}
      {canDecideUnlock && (
        <Button
          size="sm"
          disabled={grantUnlockM.isPending}
          onClick={() => grantUnlockM.mutate(mbHead.mbhId)}
        >
          {grantUnlockM.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Unlock className="mr-2 h-4 w-4" />
          )}
          Grant Unlock
        </Button>
      )}
      {canDecideUnlock && (
        <Button size="sm" variant="destructive" onClick={() => setReasonDialog("reject-unlock")}>
          Reject Unlock
        </Button>
      )}
    </div>
      {!mbHead.mbhIsActive && (canSubmit || canApprove) && (
        // Inactive heads are skipped by MB batch, the re-validate recompute and push to head,
        // so approving one never refreshes its cost snapshots (export keeps the old RM lines).
        <Alert className="w-full min-w-[240px] sm:min-w-[380px] md:min-w-[460px] border-amber-500/50">
          <AlertDescription className="text-xs sm:text-sm break-words">
            This recipe is inactive. Approving it saves the recipe, but MB batch, the automatic
            cost recompute and push to head skip inactive recipes, so its cost snapshots and
            the cost-calc export stay unchanged. Activate it (Edit → Active) first if it is used.
          </AlertDescription>
        </Alert>
      )}
      {submitBlockedByTotal && (
        // [P8-T1] Rendered as its own row below the button group (a sibling of the
        // flex-wrap button row above, not a child of it) so the button group's width
        // never constrains it. `min-w-[…]` uses absolute units on purpose — a plain
        // `w-full` alone resolves against an auto-sized ancestor's shrink-to-fit width,
        // which (per CSS intrinsic-sizing rules) ignores percentage-width descendants
        // and would just collapse back to the button row's width. The min-width floor
        // forces the ancestor to actually reserve that much space, so this genuinely
        // spans rather than getting squeezed on narrow/medium screens.
        <Alert
          variant="destructive"
          className="w-full min-w-[240px] sm:min-w-[380px] md:min-w-[460px]"
        >
          <AlertDescription className="text-xs sm:text-sm break-words">
            Composition total is {(compositionTotalPct ?? 0).toFixed(3)}%, which exceeds 100%. Fix
            the composition before submitting.
          </AlertDescription>
        </Alert>
      )}

      {supersedeOpen && (
        <MbSupersedeConfirmDialog open mbhId={mbHead.mbhId} onOpenChange={setSupersedeOpen} />
      )}

      <ReasonDialog
        open={reasonDialog === "reject"}
        onOpenChange={(o) => !o && setReasonDialog(null)}
        title="Reject MB Head"
        description="This rejects the submitted MB Head. A reason is required."
        confirmLabel="Reject"
        pending={rejectM.isPending}
        onConfirm={(reason) => {
          rejectM.mutate({ mbhId: mbHead.mbhId, reason }, { onSuccess: () => setReasonDialog(null) })
        }}
      />

      {/* K-29: reason is OPTIONAL here — reasonOptional keeps confirm enabled on an empty
          box, and an empty string is submitted so the backend retains the prior stateReason. */}
      <ReasonDialog
        open={reasonDialog === "return-to-draft"}
        onOpenChange={(o) => !o && setReasonDialog(null)}
        title="Return MB Head to Draft"
        description="This sends the rejected MB Head back to Draft for editing. A reason is optional."
        confirmLabel="Return to Draft"
        reasonOptional
        pending={returnToDraftM.isPending}
        onConfirm={(reason) => {
          returnToDraftM.mutate({ mbhId: mbHead.mbhId, reason }, { onSuccess: () => setReasonDialog(null) })
        }}
      />

      {/* 2026-08-31: reason is OPTIONAL here — same rationale as return-to-draft above.
          The prior REVOKE reason is preserved server-side when this is left empty. */}
      <ReasonDialog
        open={reasonDialog === "unrevoke"}
        onOpenChange={(o) => !o && setReasonDialog(null)}
        title="Unrevoke MB Head"
        description="This sends the revoked MB Head back to Draft for editing and resubmission. A reason is optional."
        confirmLabel="Unrevoke"
        reasonOptional
        pending={unrevokeM.isPending}
        onConfirm={(reason) => {
          unrevokeM.mutate({ mbhId: mbHead.mbhId, reason }, { onSuccess: () => setReasonDialog(null) })
        }}
      />

      {/* P10: the request reason is MANDATORY — the domain returns ErrReasonRequired
          for an empty or whitespace-only value, so `reasonOptional` is deliberately
          NOT set here. ⛔ Granting has no dialog at all: GrantUnlockMBHeadRequest
          carries no reason field. */}
      <ReasonDialog
        open={reasonDialog === "request-unlock"}
        onOpenChange={(o) => !o && setReasonDialog(null)}
        title="Request Unlock"
        description="This asks an approver to reopen this locked recipe for editing. A reason is required."
        confirmLabel="Request Unlock"
        pending={requestUnlockM.isPending}
        onConfirm={(reason) => {
          requestUnlockM.mutate({ mbhId: mbHead.mbhId, reason }, { onSuccess: () => setReasonDialog(null) })
        }}
      />

      <ReasonDialog
        open={reasonDialog === "reject-unlock"}
        onOpenChange={(o) => !o && setReasonDialog(null)}
        title="Reject Unlock Request"
        description="This refuses the pending unlock request; the recipe stays locked and returns to its previous state. A reason is required."
        confirmLabel="Reject Unlock"
        pending={rejectUnlockM.isPending}
        onConfirm={(reason) => {
          rejectUnlockM.mutate({ mbhId: mbHead.mbhId, reason }, { onSuccess: () => setReasonDialog(null) })
        }}
      />
    </div>
  )
}
