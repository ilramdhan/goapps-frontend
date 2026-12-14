import { handle } from "./_rpc"
import { CreateTqmSampleRequestRequest, ListTqmSampleRequestsRequest } from "@/types/generated/finance/v1/tqm_sample_request"

export const GET = handle("listTqmSampleRequests", ({ sp }) =>
  ListTqmSampleRequestsRequest.fromJSON({
    pagination: { page: Number(sp.get("page")) || 1, pageSize: Number(sp.get("pageSize")) || 10 },
    search: sp.get("search") ?? "",
    type: Number(sp.get("type")) || 0,
    status: Number(sp.get("status")) || 0,
    customerCode: sp.get("customerCode") ?? "",
    dateFrom: sp.get("dateFrom") ?? "",
    dateTo: sp.get("dateTo") ?? "",
    sortBy: sp.get("sortBy") ?? "",
    sortOrder: sp.get("sortOrder") ?? "",
  })
)

export const POST = handle("createTqmSampleRequest", ({ body }) => CreateTqmSampleRequestRequest.fromJSON(body), { body: true })
