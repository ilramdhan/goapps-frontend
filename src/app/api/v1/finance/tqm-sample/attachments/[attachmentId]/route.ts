import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleAttachmentClient } from "@/lib/grpc"
import { DeleteTqmSampleAttachmentRequest } from "@/types/generated/finance/v1/tqm_sample_attachment"

export const DELETE = handle(
  "deleteTqmSampleAttachment",
  ({ ids }) => DeleteTqmSampleAttachmentRequest.fromJSON({ attachmentId: ids.attachmentId }),
  { client: getTqmSampleAttachmentClient }
)
