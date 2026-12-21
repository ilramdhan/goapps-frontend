import { kypMasterHandlers, KYP_CLASSIFICATION } from "@/lib/kyp/master-bff"

const h = kypMasterHandlers(KYP_CLASSIFICATION).collection

export const GET = h.GET
export const POST = h.POST
