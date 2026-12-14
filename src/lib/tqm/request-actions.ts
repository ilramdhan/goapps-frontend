// Button visibility for a TQM sample request. Mirrors goapps-backend tqmsample/transition.go;
// the backend stays the authority (it re-checks every action).

export type Action = "update" | "submit" | "approve" | "reject" | "revise" | "cancel" | "duplicate"

export interface Me {
  userId: string
  permissions: string[]
  roles: string[]
}

const RULES: Record<Exclude<Action, "duplicate">, { from: string[]; approver?: boolean }> = {
  update: { from: ["DRAFT"] },
  submit: { from: ["DRAFT"] },
  approve: { from: ["SUBMITTED"], approver: true },
  reject: { from: ["SUBMITTED"], approver: true },
  revise: { from: ["SUBMITTED", "APPROVED", "REJECTED"] },
  cancel: { from: ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"] },
}
const ORDER: Action[] = ["update", "submit", "approve", "reject", "revise", "cancel", "duplicate"]

export function availableActions(req: { status: string; requester: string }, me: Me): Action[] {
  const sa = me.roles.includes("SUPER_ADMIN")
  const has = (role: string) => sa || me.roles.includes(role)
  const can = (a: Action) => sa || me.permissions.includes(`finance.tqmsample.request.${a}`)
  const isOwner = me.userId !== "" && me.userId === req.requester
  return ORDER.filter((a) => {
    if (!can(a)) return false
    if (a === "duplicate") return has("TQM_SAMPLE_REQUESTER") || has("TQM_SAMPLE_OFFICER")
    const r = RULES[a]
    if (!r.from.includes(req.status)) return false
    if (r.approver) return has("TQM_SAMPLE_APPROVER") && (!isOwner || sa)
    return has("TQM_SAMPLE_OFFICER") || (isOwner && has("TQM_SAMPLE_REQUESTER"))
  })
}
