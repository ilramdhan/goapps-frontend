import { handle } from "../../_rpc"
import { CreateTqmSampleFromColorRequest } from "@/types/generated/finance/v1/tqm_sample_request"

// POST { variantId } -> SAMPLE draft from an OK variant of this COLOR request.
export const POST = handle(
  "createTqmSampleFromColor",
  ({ body, requestId }) => CreateTqmSampleFromColorRequest.fromJSON({ colorRequestId: requestId, variantId: body.variantId }),
  { body: true }
)
