import { NextRequest } from "next/server"
import { ppcProxy } from "../../../_lib/proxy"

type Ctx = { params: Promise<{ sysId: string }> }

export async function POST(request: NextRequest, { params }: Ctx) {
  const { sysId } = await params
  return ppcProxy(request, "Failed to unpin MLR entry", (c, m) => c.unpinMlrEntry({ sysId }, m))
}
