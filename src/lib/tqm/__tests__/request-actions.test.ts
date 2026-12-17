import { describe, expect, it } from "vitest"
import { availableActions, canDeleteAttachment, canMakeSampleFromColor, trialActions, type Me } from "../request-actions"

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

const perm = (...a: string[]) => a.map((x) => `finance.tqmsample.${x}`)
const LAB_PERMS = perm("request.view", "labtrial.view", "labtrial.create", "labtrial.confirm", "labtrial.update", "labtrial.submit")
const SHIP_PERMS = perm("request.view", "shipment.view", "shipment.create", "shipment.update", "shipment.send")
const full = (roles: string[], userId = "x"): Me => ({ userId, roles, permissions: [...ALL, ...LAB_PERMS, ...SHIP_PERMS, ...perm("attachment.delete")] })
const officer2 = full(["TQM_SAMPLE_OFFICER"])
const lab = full(["TQM_SAMPLE_LAB"])
const despatch = full(["TQM_SAMPLE_DESPATCH"])
const typed = (status: string, type: string, requester = "u1") => ({ status, type, requester })

describe("availableActions phase 2", () => {
  it("SEND_TO_LAB: officer, COLOR only, from APPROVED or RESULT", () => {
    expect(availableActions(typed("APPROVED", "COLOR"), officer2)).toContain("sendToLab")
    expect(availableActions(typed("RESULT", "COLOR"), officer2)).toContain("sendToLab")
    expect(availableActions(typed("APPROVED", "SAMPLE"), officer2)).not.toContain("sendToLab")
    expect(availableActions(typed("LAB_TRIAL", "COLOR"), officer2)).not.toContain("sendToLab")
    expect(availableActions(typed("APPROVED", "COLOR"), lab)).not.toContain("sendToLab")
    expect(availableActions(typed("APPROVED", "COLOR"), { ...officer2, permissions: [] })).not.toContain("sendToLab")
  })
  it("SHIP: officer; COLOR from RESULT, SAMPLE from APPROVED", () => {
    expect(availableActions(typed("RESULT", "COLOR"), officer2)).toContain("ship")
    expect(availableActions(typed("APPROVED", "COLOR"), officer2)).not.toContain("ship")
    expect(availableActions(typed("APPROVED", "SAMPLE"), officer2)).toContain("ship")
    expect(availableActions(typed("RESULT", "SAMPLE"), officer2)).not.toContain("ship")
    expect(availableActions(typed("APPROVED", "SAMPLE"), despatch)).not.toContain("ship")
  })
  it("DESPATCH: DESPATCH or officer, READY_TO_SEND only", () => {
    expect(availableActions(typed("READY_TO_SEND", "COLOR"), despatch)).toContain("despatch")
    expect(availableActions(typed("READY_TO_SEND", "SAMPLE"), officer2)).toContain("despatch")
    expect(availableActions(typed("READY_TO_SEND", "COLOR"), lab)).not.toContain("despatch")
    expect(availableActions(typed("DESPATCHED", "COLOR"), despatch)).not.toContain("despatch")
  })
  it("cancel extends to LAB_TRIAL/RESULT/READY_TO_SEND but never DESPATCHED; revise does not", () => {
    for (const s of ["LAB_TRIAL", "RESULT", "READY_TO_SEND"]) {
      expect(availableActions(typed(s, "COLOR"), officer2)).toContain("cancel")
      expect(availableActions(typed(s, "COLOR"), officer2)).not.toContain("revise")
    }
    expect(availableActions(typed("DESPATCHED", "COLOR"), officer2)).not.toContain("cancel")
  })
  it("super admin gets every phase 2 role check", () => {
    const sa: Me = { userId: "z", roles: ["SUPER_ADMIN"], permissions: [] }
    expect(availableActions(typed("APPROVED", "COLOR"), sa)).toContain("sendToLab")
    expect(availableActions(typed("READY_TO_SEND", "COLOR"), sa)).toContain("despatch")
  })
})

describe("trialActions", () => {
  it("internal trial: LAB and officer may work it", () => {
    expect(trialActions({ status: "SENT", internal: true }, lab)).toEqual(["accept"])
    expect(trialActions({ status: "ACCEPTED", internal: true }, lab)).toEqual(["save", "complete"])
    expect(trialActions({ status: "ACCEPTED", internal: true }, officer2)).toEqual(["save", "complete"])
  })
  it("external trial: officer only", () => {
    expect(trialActions({ status: "SENT", internal: false }, lab)).toEqual([])
    expect(trialActions({ status: "ACCEPTED", internal: false }, lab)).toEqual([])
    expect(trialActions({ status: "SENT", internal: false }, officer2)).toEqual(["accept"])
  })
  it("DONE and CANCELLED trials have no actions; missing permission hides the button", () => {
    expect(trialActions({ status: "DONE", internal: true }, officer2)).toEqual([])
    expect(trialActions({ status: "CANCELLED", internal: true }, officer2)).toEqual([])
    expect(trialActions({ status: "ACCEPTED", internal: true }, { ...lab, permissions: perm("labtrial.submit") })).toEqual(["complete"])
  })
})

describe("attachment and sample-from-color rules", () => {
  it("delete: uploader or officer, with the permission", () => {
    const me = full(["TQM_SAMPLE_REQUESTER"], "u9")
    expect(canDeleteAttachment({ uploadedBy: "u9" }, me)).toBe(true)
    expect(canDeleteAttachment({ uploadedBy: "other" }, me)).toBe(false)
    expect(canDeleteAttachment({ uploadedBy: "other" }, officer2)).toBe(true)
    expect(canDeleteAttachment({ uploadedBy: "u9" }, { ...me, permissions: [] })).toBe(false)
  })
  it("Buat SAMPLE: requester or officer with request.create", () => {
    expect(canMakeSampleFromColor(requester)).toBe(true)
    expect(canMakeSampleFromColor(officer)).toBe(true)
    expect(canMakeSampleFromColor(approver)).toBe(false)
    expect(canMakeSampleFromColor({ ...requester, permissions: [] })).toBe(false)
  })
})
