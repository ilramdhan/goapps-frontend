import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleAttachmentClient } from "@/lib/grpc"
import { GetTqmSampleAttachmentDownloadURLRequest } from "@/types/generated/finance/v1/tqm_sample_attachment"

// Returns a presigned URL (valid 5 min); the browser opens it directly.
export const GET = handle(
  "getTqmSampleAttachmentDownloadURL",
  ({ ids }) => GetTqmSampleAttachmentDownloadURLRequest.fromJSON({ attachmentId: ids.attachmentId }),
  { client: getTqmSampleAttachmentClient }
)
