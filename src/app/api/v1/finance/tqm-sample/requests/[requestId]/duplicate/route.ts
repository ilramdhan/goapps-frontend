import { handle } from "../../_rpc"
import { DuplicateTqmSampleRequestRequest } from "@/types/generated/finance/v1/tqm_sample_request"

export const POST = handle("duplicateTqmSampleRequest", ({ requestId }) => DuplicateTqmSampleRequestRequest.fromJSON({ requestId }))
