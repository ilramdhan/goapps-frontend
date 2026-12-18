import { generateMetadata as genMeta } from "@/config/site"
import MlrMatchPageClient from "./mlr-match-page-client"

export const metadata = genMeta("MLR Match")

export default function MlrMatchPage() {
  return <MlrMatchPageClient />
}
