import { handle } from "../_rpc"
import { GetTqmSampleRequestRequest, UpdateTqmSampleRequestRequest } from "@/types/generated/finance/v1/tqm_sample_request"

export const GET = handle("getTqmSampleRequest", ({ requestId }) => GetTqmSampleRequestRequest.fromJSON({ requestId }))
export const PUT = handle("updateTqmSampleRequest", ({ body, requestId }) => UpdateTqmSampleRequestRequest.fromJSON({ ...body, requestId }), { body: true })
