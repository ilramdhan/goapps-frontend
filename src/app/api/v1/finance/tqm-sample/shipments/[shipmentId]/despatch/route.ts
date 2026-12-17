import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleShipmentClient } from "@/lib/grpc"
import { DespatchTqmSampleShipmentRequest } from "@/types/generated/finance/v1/tqm_sample_shipment"

export const POST = handle(
  "despatchTqmSampleShipment",
  ({ body, ids }) => DespatchTqmSampleShipmentRequest.fromJSON({ ...body, shipmentId: ids.shipmentId }),
  { body: true, client: getTqmSampleShipmentClient }
)
