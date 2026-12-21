import { kypRoute } from "@/lib/kyp/document-bff"
import { DeleteDraftRevisionRequest, GetRevisionRequest, SaveRevisionRequest } from "@/types/generated/finance/v1/kyp"

export const GET = kypRoute("getRevision", ({ kypId, revNo }) => GetRevisionRequest.fromJSON({ kypId, revNo }))

// Replaces the whole DRAFT content (KD-03).
export const PUT = kypRoute("saveRevision", ({ body, kypId, revNo }) => SaveRevisionRequest.fromJSON({ ...body, kypId, revNo }), {
  body: true,
})

export const DELETE = kypRoute("deleteDraftRevision", ({ kypId, revNo }) => DeleteDraftRevisionRequest.fromJSON({ kypId, revNo }))
