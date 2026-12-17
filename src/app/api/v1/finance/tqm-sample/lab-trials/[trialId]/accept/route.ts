import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleLabClient } from "@/lib/grpc"
import { AcceptTqmSampleLabTrialRequest } from "@/types/generated/finance/v1/tqm_sample_lab"

export const POST = handle("acceptTqmSampleLabTrial", ({ ids }) => AcceptTqmSampleLabTrialRequest.fromJSON({ trialId: ids.trialId }), {
  client: getTqmSampleLabClient,
})
