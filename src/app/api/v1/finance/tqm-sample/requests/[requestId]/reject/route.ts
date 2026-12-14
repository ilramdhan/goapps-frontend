import { handle } from "../../_rpc"
import { RejectTqmSampleRequestRequest } from "@/types/generated/finance/v1/tqm_sample_request"

export const POST = handle("rejectTqmSampleRequest", ({ body, requestId }) => RejectTqmSampleRequestRequest.fromJSON({ ...body, requestId }), { body: true })
