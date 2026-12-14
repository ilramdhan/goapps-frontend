import { generateMetadata as genMeta } from "@/config/site"
import MasterPageClient from "./master-page-client"

export const metadata = genMeta("TQM Sample Master")

export default function TqmSampleMasterPage() {
  return <MasterPageClient />
}
