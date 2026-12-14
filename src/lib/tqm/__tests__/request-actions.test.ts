import { describe, expect, it } from "vitest"
import { availableActions, type Me } from "../request-actions"

const P = (...a: string[]) => a.map((x) => `finance.tqmsample.request.${x}`)
const ALL = P("update", "submit", "approve", "reject", "revise", "cancel", "duplicate", "create")

const requester: Me = { userId: "u1", roles: ["TQM_SAMPLE_REQUESTER"], permissions: ALL }
const officer: Me = { userId: "u2", roles: ["TQM_SAMPLE_OFFICER"], permissions: ALL }
const approver: Me = { userId: "u3", roles: ["TQM_SAMPLE_APPROVER"], permissions: ALL }
const req = (status: string, requester = "u1") => ({ status, requester })

describe("availableActions", () => {
  it("owner requester on DRAFT", () => {
    expect(availableActions(req("DRAFT"), requester)).toEqual(["update", "submit", "cancel", "duplicate"])
  })
  it("requester gets nothing but duplicate on someone else's request", () => {
    expect(availableActions(req("DRAFT", "other"), requester)).toEqual(["duplicate"])
  })
  it("approver on SUBMITTED, not owner", () => {
    expect(availableActions(req("SUBMITTED"), approver)).toEqual(["approve", "reject"])
  })
  it("approver who owns the request cannot approve/reject", () => {
    const me = { ...approver, userId: "u1" }
    expect(availableActions(req("SUBMITTED"), me)).not.toContain("approve")
    expect(availableActions(req("SUBMITTED"), me)).not.toContain("reject")
  })
  it("super admin passes roles and may self-approve", () => {
    const sa: Me = { userId: "u1", roles: ["SUPER_ADMIN"], permissions: [] }
    expect(availableActions(req("SUBMITTED"), sa)).toEqual(["approve", "reject", "revise", "cancel", "duplicate"])
    expect(availableActions(req("SUBMITTED", "x"), sa)).toEqual(["approve", "reject", "revise", "cancel", "duplicate"])
  })
  it("officer on APPROVED", () => {
    expect(availableActions(req("APPROVED"), officer)).toEqual(["revise", "cancel", "duplicate"])
  })
  it("CANCELLED allows only duplicate, and only with the permission", () => {
    expect(availableActions(req("CANCELLED"), officer)).toEqual(["duplicate"])
    expect(availableActions(req("CANCELLED"), { ...officer, permissions: P("view") })).toEqual([])
  })
  it("missing permission hides the button", () => {
    expect(availableActions(req("DRAFT"), { ...requester, permissions: P("update") })).toEqual(["update"])
  })
})
