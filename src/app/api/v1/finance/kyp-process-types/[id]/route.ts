import { kypMasterHandlers, KYP_PROCESS_TYPE } from "@/lib/kyp/master-bff"

const h = kypMasterHandlers(KYP_PROCESS_TYPE).item

export const GET = h.GET
export const PUT = h.PUT
export const DELETE = h.DELETE
