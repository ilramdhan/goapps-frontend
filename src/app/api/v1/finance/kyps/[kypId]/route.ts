import { kypRoute } from "@/lib/kyp/document-bff"
import { GetKypRequest } from "@/types/generated/finance/v1/kyp"

export const GET = kypRoute("getKyp", ({ kypId }) => GetKypRequest.fromJSON({ kypId }))
