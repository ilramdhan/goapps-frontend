import { generateMetadata as genMeta } from "@/config/site"
import RequestsPageClient from "./requests-page-client"

export const metadata = genMeta("TQM Sample Requests")

export default function TqmSampleRequestsPage() {
  return <RequestsPageClient />
}
