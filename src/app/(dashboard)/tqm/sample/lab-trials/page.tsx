import { generateMetadata as genMeta } from "@/config/site"
import LabTrialsPageClient from "./lab-trials-page-client"

export const metadata = genMeta("TQM Sample Lab Trial")

export default function TqmSampleLabTrialsPage() {
  return <LabTrialsPageClient />
}
