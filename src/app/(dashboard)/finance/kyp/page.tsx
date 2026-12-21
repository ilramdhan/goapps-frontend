import { generateMetadata as genMeta } from "@/config/site"
import KypPageClient from "./kyp-page-client"

export const metadata = genMeta("KYP")

export default function KypPage() {
  return <KypPageClient />
}
