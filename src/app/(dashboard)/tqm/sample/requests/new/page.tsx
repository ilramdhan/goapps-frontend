import { generateMetadata as genMeta } from "@/config/site"
import NewRequestClient from "./new-request-client"

export const metadata = genMeta("New TQM Sample Request")

export default function NewTqmSampleRequestPage() {
  return <NewRequestClient />
}
