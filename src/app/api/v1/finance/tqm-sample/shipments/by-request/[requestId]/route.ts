import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleShipmentClient } from "@/lib/grpc"
import { GetTqmSampleShipmentByRequestRequest } from "@/types/generated/finance/v1/tqm_sample_shipment"

export const GET = handle(
  "getTqmSampleShipmentByRequest",
  ({ requestId }) => GetTqmSampleShipmentByRequestRequest.fromJSON({ requestId }),
  { client: getTqmSampleShipmentClient }
)
