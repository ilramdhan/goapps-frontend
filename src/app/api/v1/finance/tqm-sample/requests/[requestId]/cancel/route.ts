import { handle } from "../../_rpc"
import { CancelTqmSampleRequestRequest } from "@/types/generated/finance/v1/tqm_sample_request"

export const POST = handle("cancelTqmSampleRequest", ({ body, requestId }) => CancelTqmSampleRequestRequest.fromJSON({ ...body, requestId }), { body: true })
