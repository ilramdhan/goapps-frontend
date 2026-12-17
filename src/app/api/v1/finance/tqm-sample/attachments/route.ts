import { handle } from "@/app/api/v1/finance/tqm-sample/requests/_rpc"
import { getTqmSampleAttachmentClient } from "@/lib/grpc"
import { ListTqmSampleAttachmentsRequest, UploadTqmSampleAttachmentRequest } from "@/types/generated/finance/v1/tqm_sample_attachment"

export const GET = handle(
  "listTqmSampleAttachments",
  ({ sp }) => ListTqmSampleAttachmentsRequest.fromJSON({ requestId: Number(sp.get("requestId")) || 0 }),
  { client: getTqmSampleAttachmentClient }
)

// Body: { requestId, variantId (0 = request level), filename, mimeType, fileContent (base64) }. The backend re-validates type/size.
export const POST = handle("uploadTqmSampleAttachment", ({ body }) => UploadTqmSampleAttachmentRequest.fromJSON(body), {
  body: true,
  client: getTqmSampleAttachmentClient,
})
