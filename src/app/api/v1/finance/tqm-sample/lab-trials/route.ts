import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleLabClient } from "@/lib/grpc"
import { ListTqmSampleLabTrialsRequest } from "@/types/generated/finance/v1/tqm_sample_lab"

export const GET = handle(
  "listTqmSampleLabTrials",
  ({ sp }) =>
    ListTqmSampleLabTrialsRequest.fromJSON({
      page: Number(sp.get("page")) || 1,
      pageSize: Number(sp.get("pageSize")) || 10,
      status: Number(sp.get("status")) || 0,
      supplierId: Number(sp.get("supplierId")) || 0,
      search: sp.get("search") ?? "",
    }),
  { client: getTqmSampleLabClient }
)
