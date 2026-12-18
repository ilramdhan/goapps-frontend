import { NextRequest } from "next/server"
import { ppcProxy, qStr } from "../../_lib/proxy"

// MLR actuals that reached no plan item, per reason (PL009, PLD-04).
export async function GET(request: NextRequest) {
  const sp = new URL(request.url).searchParams
  return ppcProxy(request, "Failed to get unallocated actuals", (c, m) =>
    c.getUnallocatedActuals(
      { fromDate: qStr(sp, "fromDate", "from_date"), toDate: qStr(sp, "toDate", "to_date") },
      m
    )
  )
}
