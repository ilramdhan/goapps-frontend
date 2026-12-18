// Shared BFF helper for the TQM sample request routes: auth passthrough, JSON -> proto defaults, error mapping.
// FAILED_PRECONDITION (status changed underneath, expected_status mismatch) is returned as HTTP 412 so the UI can say "reload".

import { NextRequest, NextResponse } from "next/server"
import { status as grpcStatus } from "@grpc/grpc-js"
import { getTqmSampleRequestClient, createMetadataFromRequest, isGrpcError, handleGrpcError, grpcErrorToResponse } from "@/lib/grpc"
import { withCamelAliases } from "@/lib/tqm/query-params"

type Rpc = (req: unknown, md: unknown) => Promise<Record<string, unknown>>
export type IdCtx = { params: Promise<Record<string, string | undefined>> }

/**
 * Builds a route handler for one RPC. `build` turns (body, ids, searchParams) into the proto request;
 * pass the generated `fromJSON` inside it so missing fields get proto defaults.
 * `opts.client` picks the gRPC service (default: request service); `id` is the numeric value of the [requestId] segment,
 * `ids` holds every numeric path segment by name (trialId, shipmentId, attachmentId).
 */
export function handle(
  rpcName: string,
  build: (a: { body: Record<string, unknown>; requestId: number; ids: Record<string, number>; sp: URLSearchParams }) => unknown,
  opts: { body?: boolean; client?: () => unknown } = {}
) {
  return async (request: NextRequest, ctx?: IdCtx) => {
    try {
      const body = opts.body ? await request.json().catch(() => ({})) : {}
      // Static routes get a ctx whose params resolve to undefined.
      const params = (await ctx?.params) ?? {}
      const ids = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Number(v ?? 0)]))
      const requestId = ids.requestId ?? 0
      const client = (opts.client ?? getTqmSampleRequestClient)() as unknown as Record<string, Rpc>
      const r = await client[rpcName](
        build({ body, requestId, ids, sp: withCamelAliases(new URL(request.url).searchParams) }),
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
