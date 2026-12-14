import { handle } from "../../_rpc"
import { ReviseTqmSampleRequestRequest } from "@/types/generated/finance/v1/tqm_sample_request"

export const POST = handle("reviseTqmSampleRequest", ({ body, requestId }) => ReviseTqmSampleRequestRequest.fromJSON({ ...body, requestId }), { body: true })
