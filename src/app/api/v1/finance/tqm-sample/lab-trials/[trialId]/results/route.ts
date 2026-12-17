import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleLabClient } from "@/lib/grpc"
import { SaveTqmSampleLabResultsRequest } from "@/types/generated/finance/v1/tqm_sample_lab"

export const PUT = handle(
  "saveTqmSampleLabResults",
  ({ body, ids }) => SaveTqmSampleLabResultsRequest.fromJSON({ ...body, trialId: ids.trialId }),
  { body: true, client: getTqmSampleLabClient }
)
