// Shared BFF helper for the TQM sample request routes: auth passthrough, JSON -> proto defaults, error mapping.
// FAILED_PRECONDITION (status changed underneath, expected_status mismatch) is returned as HTTP 412 so the UI can say "reload".

import { NextRequest, NextResponse } from "next/server"
import { status as grpcStatus } from "@grpc/grpc-js"
import { getTqmSampleRequestClient, createMetadataFromRequest, isGrpcError, handleGrpcError, grpcErrorToResponse } from "@/lib/grpc"

type Rpc = (req: unknown, md: unknown) => Promise<Record<string, unknown>>
export type IdCtx = { params: Promise<{ requestId?: string }> }

/**
 * Builds a route handler for one RPC. `build` turns (body, requestId, searchParams) into the proto request;
 * pass the generated `fromJSON` inside it so missing fields get proto defaults.
 */
export function handle(
  rpcName: string,
  build: (a: { body: Record<string, unknown>; requestId: number; sp: URLSearchParams }) => unknown,
  opts: { body?: boolean } = {}
) {
  return async (request: NextRequest, ctx?: IdCtx) => {
    try {
      const body = opts.body ? await request.json().catch(() => ({})) : {}
      // Static routes (requests/) get a ctx whose params resolve to undefined.
      const requestId = Number((await ctx?.params)?.requestId ?? 0)
      const client = getTqmSampleRequestClient() as unknown as Record<string, Rpc>
      const r = await client[rpcName](
        build({ body, requestId, sp: new URL(request.url).searchParams }),
        createMetadataFromRequest(request)
      )
      // The backend folds business errors into base (HTTP 200). Surface base.statusCode as the HTTP status so
      // apiClient throws and the hooks see e.g. 412 (reload) / 403 (self-approval) instead of a success toast.
      const base = r.base as { isSuccess?: boolean; statusCode?: string } | undefined
      if (!base || base.isSuccess) return NextResponse.json(r)
      const code = Number(base.statusCode)
      return NextResponse.json(r, { status: code >= 400 && code < 600 ? code : 400 })
    } catch (error) {
      if (isGrpcError(error)) {
        if (error.code === grpcStatus.FAILED_PRECONDITION) return NextResponse.json(grpcErrorToResponse(error), { status: 412 })
        return handleGrpcError(error)
      }
      console.error(`Error ${rpcName}:`, error)
      return NextResponse.json(
        { base: { isSuccess: false, statusCode: "500", message: `Failed ${rpcName}`, validationErrors: [] } },
        { status: 500 }
      )
    }
  }
}
