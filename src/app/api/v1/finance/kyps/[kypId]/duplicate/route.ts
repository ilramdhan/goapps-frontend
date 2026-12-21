import { kypRoute } from "@/lib/kyp/document-bff"
import { DuplicateKypRequest } from "@/types/generated/finance/v1/kyp"

export const POST = kypRoute("duplicateKyp", ({ body, kypId }) => DuplicateKypRequest.fromJSON({ ...body, kypId }), { body: true })
