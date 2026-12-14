import { handle } from "../../_rpc"
import { ApproveTqmSampleRequestRequest } from "@/types/generated/finance/v1/tqm_sample_request"

export const POST = handle("approveTqmSampleRequest", ({ body, requestId }) => ApproveTqmSampleRequestRequest.fromJSON({ ...body, requestId }), { body: true })
