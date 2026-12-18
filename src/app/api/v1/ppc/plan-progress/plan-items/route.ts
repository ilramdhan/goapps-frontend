import { NextRequest } from "next/server"
import { ppcProxy, qIntList } from "../../_lib/proxy"

// Plan item progress from MLR actuals (PL009, PLD-04). ?planItemIds=1,2,3
export async function GET(request: NextRequest) {
  const sp = new URL(request.url).searchParams
  return ppcProxy(request, "Failed to get plan item progress", (c, m) =>
    c.getPlanItemProgress({ planItemIds: qIntList(sp, "planItemIds", "plan_item_ids") }, m)
  )
}
