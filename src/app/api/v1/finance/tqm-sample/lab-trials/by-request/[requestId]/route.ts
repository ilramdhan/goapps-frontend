import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleLabClient } from "@/lib/grpc"
import { ListTqmSampleLabTrialsByRequestRequest } from "@/types/generated/finance/v1/tqm_sample_lab"

export const GET = handle(
  "listTqmSampleLabTrialsByRequest",
  ({ requestId }) => ListTqmSampleLabTrialsByRequestRequest.fromJSON({ requestId }),
  { client: getTqmSampleLabClient }
)
