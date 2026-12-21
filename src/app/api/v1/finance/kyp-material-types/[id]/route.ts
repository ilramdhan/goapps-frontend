import { kypMasterHandlers, KYP_MATERIAL_TYPE } from "@/lib/kyp/master-bff"

const h = kypMasterHandlers(KYP_MATERIAL_TYPE).item

export const GET = h.GET
export const PUT = h.PUT
export const DELETE = h.DELETE
