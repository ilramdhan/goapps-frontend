import { generateMetadata as genMeta } from "@/config/site"
import KypDetailClient from "./kyp-detail-client"

export const metadata = genMeta("KYP Detail")

export default async function KypDetailPage({ params }: { params: Promise<{ kypId: string }> }) {
  const { kypId } = await params
  return <KypDetailClient kypId={Number(kypId)} />
}
