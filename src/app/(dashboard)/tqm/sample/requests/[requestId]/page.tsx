import { generateMetadata as genMeta } from "@/config/site"
import RequestDetailClient from "./request-detail-client"

export const metadata = genMeta("TQM Sample Request")

export default async function TqmSampleRequestDetailPage({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params
  return <RequestDetailClient requestId={Number(requestId) || 0} />
}
