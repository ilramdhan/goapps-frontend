// BFF helper for the KYP document routes (KypService): auth passthrough, JSON -> proto defaults, error mapping.
// The backend folds business errors into `base` (HTTP 200); this helper surfaces base.statusCode as the HTTP
// status so apiClient throws and the hooks can tell a 409 (draft exists / not a draft) from a 400 (invalid graph).

import { NextRequest, NextResponse } from "next/server"
import { getKypClient, createMetadataFromRequest, isGrpcError, handleGrpcError } from "@/lib/grpc"
import { httpStatusFromBase } from "@/lib/grpc/base-status"

type Rpc = (req: unknown, md: unknown) => Promise<Record<string, unknown>>
export type KypCtx = { params: Promise<Record<string, string | undefined>> }

export interface KypRouteArgs {
  body: Record<string, unknown>
  kypId: number
  revNo: number
  sp: URLSearchParams
}

/**
 * Builds a route handler for one KypService RPC. `build` turns the request into the proto request;
 * pass the generated `fromJSON` inside it so missing fields get proto defaults.
 */
export function kypRoute(rpcName: string, build: (a: KypRouteArgs) => unknown, opts: { body?: boolean } = {}) {
  return async (request: NextRequest, ctx?: KypCtx) => {
    try {
      const body = opts.body ? await request.json().catch(() => ({})) : {}
      const params = (await ctx?.params) ?? {}
      const kypId = Number(params.kypId ?? 0)
      const revNo = Number(params.revNo ?? 0)
      // Path ids must be whole numbers (kypId >= 1, revNo >= 0); "abc" or "1.5" is a client error, not a 500.
      if ((params.kypId !== undefined && !(Number.isInteger(kypId) && kypId > 0)) ||
        (params.revNo !== undefined && !(Number.isInteger(revNo) && revNo >= 0))) {
        return NextResponse.json(
          { base: { isSuccess: false, statusCode: "400", message: "Invalid KYP id or revision number", validationErrors: [] } },
          { status: 400 }
        )
      }
      const client = getKypClient() as unknown as Record<string, Rpc>
      const r = await client[rpcName](
        build({ body, kypId, revNo, sp: new URL(request.url).searchParams }),
        createMetadataFromRequest(request)
      )
      const base = r.base as { isSuccess?: boolean; statusCode?: string } | undefined
      return NextResponse.json(r, { status: httpStatusFromBase(base) })
    } catch (error) {
      if (isGrpcError(error)) return handleGrpcError(error)
      console.error(`Error ${rpcName}:`, error)
      return NextResponse.json(
        { base: { isSuccess: false, statusCode: "500", message: `Failed ${rpcName}`, validationErrors: [] } },
        { status: 500 }
      )
    }
  }
}

/** Reads a query param by camelCase or snake_case name. */
export function qp(sp: URLSearchParams, camel: string): string {
  return sp.get(camel) ?? sp.get(camel.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)) ?? ""
}
