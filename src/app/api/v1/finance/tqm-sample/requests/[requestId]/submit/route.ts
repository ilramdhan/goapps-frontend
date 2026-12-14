import { handle } from "../../_rpc"
import { SubmitTqmSampleRequestRequest } from "@/types/generated/finance/v1/tqm_sample_request"

export const POST = handle("submitTqmSampleRequest", ({ requestId }) => SubmitTqmSampleRequestRequest.fromJSON({ requestId }))
