import { NextRequest } from "next/server"
import { ppcProxy, page, pageSize, qStr, qIntOpt } from "../_lib/proxy"

// MLR entries with their plan item match (PL008, PLD-03).
export async function GET(request: NextRequest) {
  const sp = new URL(request.url).searchParams
  return ppcProxy(request, "Failed to list MLR entries", (c, m) =>
    c.listMlrEntries(
      {
        page: page(sp),
        pageSize: pageSize(sp),
        matchStatus: qStr(sp, "matchStatus", "match_status"),
        matchReason: qStr(sp, "matchReason", "match_reason"),
        area: qStr(sp, "area"),
        month: qStr(sp, "month"),
        search: qStr(sp, "search"),
        planItemId: qIntOpt(sp, "planItemId", "plan_item_id"),
      },
      m
    )
  )
}
