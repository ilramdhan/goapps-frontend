import { kypMasterHandlers, KYP_CLASSIFICATION } from "@/lib/kyp/master-bff"

const h = kypMasterHandlers(KYP_CLASSIFICATION).item

export const GET = h.GET
export const PUT = h.PUT
export const DELETE = h.DELETE
