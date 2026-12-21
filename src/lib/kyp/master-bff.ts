// Shared BFF handlers for the three KYP master entities (process type, classification, material type).
// RPC names follow the proto pattern {list|get|create|update|delete}Kyp{Singular} / listKyp{Plural}.

import { NextRequest, NextResponse } from "next/server"
import { getKypMasterClient, createMetadataFromRequest, isGrpcError, handleGrpcError } from "@/lib/grpc"

type Rpc = (req: unknown, md: unknown) => Promise<Record<string, unknown>>
type Ctx = { params: Promise<{ id: string }> }

export interface KypMasterEntity {
  /** e.g. "ProcessType" -> getKypProcessType */
  singular: string
  /** e.g. "ProcessTypes" -> listKypProcessTypes */
  plural: string
  /** proto id field, e.g. "processTypeId" */
  idField: string
}

function rpc(name: string): Rpc {
  const client = getKypMasterClient() as unknown as Record<string, Rpc>
  return (req, md) => client[name](req, md)
}

function fail(error: unknown, what: string) {
  if (isGrpcError(error)) return handleGrpcError(error)
  console.error(`Error ${what}:`, error)
  return NextResponse.json(
    { base: { isSuccess: false, statusCode: "500", message: `Failed ${what}`, validationErrors: [] } },
    { status: 500 }
  )
}

function q(sp: URLSearchParams, camel: string): string | null {
  return sp.get(camel) ?? sp.get(camel.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`))
}

export function kypMasterHandlers(e: KypMasterEntity) {
  const one = e.singular.toLowerCase()
  const many = e.plural.toLowerCase()
  const idOf = async (ctx: Ctx) => ({ [e.idField]: Number((await ctx.params).id) })

  return {
    collection: {
      async GET(request: NextRequest) {
        try {
          const sp = new URL(request.url).searchParams
          const r = await rpc(`listKyp${e.plural}`)(
            {
              page: Number(sp.get("page")) || 1,
              pageSize: Number(q(sp, "pageSize")) || 10,
              search: sp.get("search") || "",
              activeFilter: Number(q(sp, "activeFilter")) || 0,
              sortBy: q(sp, "sortBy") || "",
              sortOrder: q(sp, "sortOrder") || "",
            },
            createMetadataFromRequest(request)
          )
          return NextResponse.json({ base: r.base, data: r.data, pagination: r.pagination })
        } catch (error) {
          return fail(error, `fetching ${many}`)
        }
      },
      async POST(request: NextRequest) {
        try {
          const r = await rpc(`createKyp${e.singular}`)(await request.json(), createMetadataFromRequest(request))
          return NextResponse.json({ base: r.base, data: r.data })
        } catch (error) {
          return fail(error, `creating ${one}`)
        }
      },
    },
    item: {
      async GET(request: NextRequest, ctx: Ctx) {
        try {
          const r = await rpc(`getKyp${e.singular}`)(await idOf(ctx), createMetadataFromRequest(request))
          return NextResponse.json({ base: r.base, data: r.data })
        } catch (error) {
          return fail(error, `fetching ${one}`)
        }
      },
      async PUT(request: NextRequest, ctx: Ctx) {
        try {
          const body = await request.json()
          const r = await rpc(`updateKyp${e.singular}`)({ ...body, ...(await idOf(ctx)) }, createMetadataFromRequest(request))
          return NextResponse.json({ base: r.base, data: r.data })
        } catch (error) {
          return fail(error, `updating ${one}`)
        }
      },
      // Soft delete: the backend sets is_active = false.
      async DELETE(request: NextRequest, ctx: Ctx) {
        try {
          const r = await rpc(`deleteKyp${e.singular}`)(await idOf(ctx), createMetadataFromRequest(request))
          return NextResponse.json({ base: r.base })
        } catch (error) {
          return fail(error, `deleting ${one}`)
        }
      },
    },
  }
}

export const KYP_PROCESS_TYPE = { singular: "ProcessType", plural: "ProcessTypes", idField: "processTypeId" } as const
export const KYP_CLASSIFICATION = { singular: "Classification", plural: "Classifications", idField: "classificationId" } as const
export const KYP_MATERIAL_TYPE = { singular: "MaterialType", plural: "MaterialTypes", idField: "materialTypeId" } as const
