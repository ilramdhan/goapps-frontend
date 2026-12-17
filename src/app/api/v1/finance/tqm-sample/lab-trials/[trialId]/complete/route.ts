import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleLabClient } from "@/lib/grpc"
import { CompleteTqmSampleLabTrialRequest } from "@/types/generated/finance/v1/tqm_sample_lab"

export const POST = handle(
  "completeTqmSampleLabTrial",
  ({ body, ids }) => CompleteTqmSampleLabTrialRequest.fromJSON({ ...body, trialId: ids.trialId }),
  { body: true, client: getTqmSampleLabClient }
)
