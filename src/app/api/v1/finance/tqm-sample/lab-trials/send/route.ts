import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleLabClient } from "@/lib/grpc"
import { SendTqmSampleToLabRequest } from "@/types/generated/finance/v1/tqm_sample_lab"

export const POST = handle("sendTqmSampleToLab", ({ body }) => SendTqmSampleToLabRequest.fromJSON(body), {
  body: true,
  client: getTqmSampleLabClient,
})
