import { kypMasterHandlers, KYP_PROCESS_TYPE } from "@/lib/kyp/master-bff"

const h = kypMasterHandlers(KYP_PROCESS_TYPE).collection

export const GET = h.GET
export const POST = h.POST
