import { kypRoute } from "@/lib/kyp/document-bff"
import { ReleaseRevisionRequest } from "@/types/generated/finance/v1/kyp"

export const POST = kypRoute("releaseRevision", ({ kypId, revNo }) => ReleaseRevisionRequest.fromJSON({ kypId, revNo }))
