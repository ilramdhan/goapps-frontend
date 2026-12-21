import { kypMasterHandlers, KYP_MATERIAL_TYPE } from "@/lib/kyp/master-bff"

const h = kypMasterHandlers(KYP_MATERIAL_TYPE).collection

export const GET = h.GET
export const POST = h.POST
