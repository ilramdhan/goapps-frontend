import { generateMetadata as genMeta } from "@/config/site"
import DespatchPageClient from "./despatch-page-client"

export const metadata = genMeta("TQM Sample Pengiriman")

export default function TqmSampleDespatchPage() {
  return <DespatchPageClient />
}
