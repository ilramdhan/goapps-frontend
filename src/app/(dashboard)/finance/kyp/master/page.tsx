import { generateMetadata as genMeta } from "@/config/site"
import KypMasterPageClient from "./kyp-master-page-client"

export const metadata = genMeta("KYP Master")

export default function KypMasterPage() {
  return <KypMasterPageClient />
}
