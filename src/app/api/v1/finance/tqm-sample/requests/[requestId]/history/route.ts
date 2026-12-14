import { handle } from "../../_rpc"
import { ListTqmSampleRequestHistoryRequest } from "@/types/generated/finance/v1/tqm_sample_request"

export const GET = handle("listTqmSampleRequestHistory", ({ requestId }) => ListTqmSampleRequestHistoryRequest.fromJSON({ requestId }))
