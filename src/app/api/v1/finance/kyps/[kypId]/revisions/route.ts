import { kypRoute } from "@/lib/kyp/document-bff"
import { CreateRevisionRequest } from "@/types/generated/finance/v1/kyp"

// "Buat revisi": copy the newest RELEASED revision into a new DRAFT (409 when a DRAFT already exists).
export const POST = kypRoute("createRevision", ({ kypId }) => CreateRevisionRequest.fromJSON({ kypId }))
