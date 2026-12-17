import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleShipmentClient } from "@/lib/grpc"
import { CreateTqmSampleShipmentRequest, ListTqmSampleShipmentsRequest } from "@/types/generated/finance/v1/tqm_sample_shipment"

export const GET = handle(
  "listTqmSampleShipments",
  ({ sp }) =>
    ListTqmSampleShipmentsRequest.fromJSON({
      page: Number(sp.get("page")) || 1,
      pageSize: Number(sp.get("pageSize")) || 10,
      status: Number(sp.get("status")) || 0,
      search: sp.get("search") ?? "",
    }),
  { client: getTqmSampleShipmentClient }
)

export const POST = handle("createTqmSampleShipment", ({ body }) => CreateTqmSampleShipmentRequest.fromJSON(body), {
  body: true,
  client: getTqmSampleShipmentClient,
})
