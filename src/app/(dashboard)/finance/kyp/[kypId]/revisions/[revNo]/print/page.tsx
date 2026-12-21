import { generateMetadata as genMeta } from "@/config/site"
import KypPrintClient from "./kyp-print-client"

export const metadata = genMeta("KYP Print")

export default async function KypPrintRoute({ params }: { params: Promise<{ kypId: string; revNo: string }> }) {
  const { kypId, revNo } = await params
  return <KypPrintClient kypId={Number(kypId)} revNo={Number(revNo)} />
}
