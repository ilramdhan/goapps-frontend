import { NextRequest } from "next/server"
import { ppcProxy, qIntList } from "../../_lib/proxy"

// Demand progress from MLR actuals (PL009, PLD-04). ?demandIds=1,2,3
export async function GET(request: NextRequest) {
  const sp = new URL(request.url).searchParams
  return ppcProxy(request, "Failed to get demand progress", (c, m) =>
    c.getDemandProgress({ demandIds: qIntList(sp, "demandIds", "demand_ids") }, m)
  )
}
