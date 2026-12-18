import { NextRequest } from "next/server"
import { ppcProxy } from "../../../_lib/proxy"

type Ctx = { params: Promise<{ sysId: string }> }

export async function POST(request: NextRequest, { params }: Ctx) {
  const { sysId } = await params
  const body = await request.json()
  return ppcProxy(request, "Failed to pin MLR entry", (c, m) =>
    c.pinMlrEntry({ sysId, planItemId: Number(body.planItemId) }, m)
  )
}
