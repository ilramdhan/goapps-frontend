// Button visibility for a TQM sample request. Mirrors goapps-backend tqmsample/transition.go;
// the backend stays the authority (it re-checks every action).

export type Action =
  | "update" | "submit" | "approve" | "reject" | "revise" | "cancel" | "duplicate"
  | "sendToLab" | "ship" | "despatch"

export interface Me {
  userId: string
  permissions: string[]
  roles: string[]
}

type Who = "owner" | "approver" | "officer" | "despatch"
interface Rule { from?: string[]; fromBy?: Record<string, string[]>; types?: string[]; who: Who; perm?: string }

const RULES: Record<Exclude<Action, "duplicate">, Rule> = {
  update: { from: ["DRAFT"], who: "owner" },
  submit: { from: ["DRAFT"], who: "owner" },
  approve: { from: ["SUBMITTED"], who: "approver" },
  reject: { from: ["SUBMITTED"], who: "approver" },
  revise: { from: ["SUBMITTED", "APPROVED", "REJECTED"], who: "owner" },
  cancel: { from: ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "LAB_TRIAL", "RESULT", "READY_TO_SEND"], who: "owner" },
  sendToLab: { from: ["APPROVED", "RESULT"], types: ["COLOR"], who: "officer", perm: "labtrial.create" },
  ship: { fromBy: { COLOR: ["RESULT"], SAMPLE: ["APPROVED"] }, who: "officer", perm: "shipment.create" },
  despatch: { from: ["READY_TO_SEND"], who: "despatch", perm: "shipment.send" },
}
const ORDER: Action[] = ["update", "submit", "approve", "reject", "sendToLab", "ship", "despatch", "revise", "cancel", "duplicate"]

const isSuper = (me: Me) => me.roles.includes("SUPER_ADMIN")
const hasRole = (me: Me, role: string) => isSuper(me) || me.roles.includes(role)
const hasPerm = (me: Me, code: string) => isSuper(me) || me.permissions.includes(`finance.tqmsample.${code}`)

export function availableActions(req: { status: string; requester: string; type?: string }, me: Me): Action[] {
  const isOwner = me.userId !== "" && me.userId === req.requester
  return ORDER.filter((a) => {
    if (a === "duplicate") return hasPerm(me, "request.duplicate") && canMakeSampleFromColor(me, false)
    const r = RULES[a]
    if (!hasPerm(me, r.perm ?? `request.${a}`)) return false
    const from = r.fromBy ? r.fromBy[req.type ?? ""] ?? [] : r.from ?? []
    if (!from.includes(req.status)) return false
    if (r.types && !r.types.includes(req.type ?? "")) return false
    switch (r.who) {
      case "approver": return hasRole(me, "TQM_SAMPLE_APPROVER") && (!isOwner || isSuper(me))
      case "officer": return hasRole(me, "TQM_SAMPLE_OFFICER")
      case "despatch": return hasRole(me, "TQM_SAMPLE_DESPATCH") || hasRole(me, "TQM_SAMPLE_OFFICER")
      default: return hasRole(me, "TQM_SAMPLE_OFFICER") || (isOwner && hasRole(me, "TQM_SAMPLE_REQUESTER"))
    }
  })
}

export type TrialAction = "accept" | "save" | "complete"
const TRIAL_PERM: Record<TrialAction, string> = { accept: "labtrial.confirm", save: "labtrial.update", complete: "labtrial.submit" }

/** Internal-supplier trial: LAB or OFFICER; external-supplier trial: OFFICER only. */
export function trialActions(trial: { status: string; internal: boolean }, me: Me): TrialAction[] {
  if (!(hasRole(me, "TQM_SAMPLE_OFFICER") || (trial.internal && hasRole(me, "TQM_SAMPLE_LAB")))) return []
  const list: TrialAction[] = trial.status === "SENT" ? ["accept"] : trial.status === "ACCEPTED" ? ["save", "complete"] : []
  return list.filter((a) => hasPerm(me, TRIAL_PERM[a]))
}

/** Only the uploader or an officer may delete a file. */
export function canDeleteAttachment(att: { uploadedBy: string }, me: Me): boolean {
  if (!hasPerm(me, "attachment.delete")) return false
  return hasRole(me, "TQM_SAMPLE_OFFICER") || (me.userId !== "" && me.userId === att.uploadedBy)
}

/** Duplicate and "Buat SAMPLE" share the same actor rule (REQUESTER or OFFICER). */
export function canMakeSampleFromColor(me: Me, checkPerm = true): boolean {
  if (checkPerm && !hasPerm(me, "request.create")) return false
  return hasRole(me, "TQM_SAMPLE_REQUESTER") || hasRole(me, "TQM_SAMPLE_OFFICER")
}
