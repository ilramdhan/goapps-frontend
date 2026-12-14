// Shared BFF handlers for the four TQM sample master entities (lookup, base color, color, supplier).
// Each route.ts is a thin re-export; the RPC names follow the proto pattern
// {list|get|create|update|deactivate|export|import}TqmSample{Entity} / downloadTqmSample{Entity}Template.
// ponytail: one factory instead of 20 near-identical files; split an entity out if its routes diverge.

import { NextRequest, NextResponse } from "next/server"
import { getTqmSampleMasterClient, createMetadataFromRequest, isGrpcError, handleGrpcError } from "@/lib/grpc"

type Rpc = (req: unknown, md: unknown) => Promise<Record<string, unknown>>
type Ctx = { params: Promise<{ id: string }> }

export interface Entity {
  /** e.g. "Lookup" -> getTqmSampleLookup */
  singular: string
  /** e.g. "Lookups" -> listTqmSampleLookups */
  plural: string
  /** proto id field, e.g. "lookupId" */
  idField: string
  /** extra list/export filters: name -> "string" | "number" */
  filters?: Record<string, "string" | "number">
}

function rpc(name: string): Rpc {
  const client = getTqmSampleMasterClient() as unknown as Record<string, Rpc>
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

function filtersOf(e: Entity, sp: URLSearchParams) {
  const out: Record<string, unknown> = { activeFilter: Number(q(sp, "activeFilter")) || 0 }
  for (const [name, kind] of Object.entries(e.filters ?? {})) {
    const v = q(sp, name)
    out[name] = kind === "number" ? Number(v) || 0 : v || ""
  }
  return out
}

export function entityHandlers(e: Entity) {
  const key = `TqmSample${e.singular}`
  const keyPlural = `TqmSample${e.plural}`
  const idOf = async (ctx: Ctx) => ({ [e.idField]: Number((await ctx.params).id) })

  const bytesJson = (r: Record<string, unknown>) =>
    NextResponse.json({
      base: r.base,
      fileContent: Buffer.from(r.fileContent as Uint8Array).toString("base64"),
      fileName: r.fileName,
    })

  return {
    collection: {
      async GET(request: NextRequest) {
        try {
          const sp = new URL(request.url).searchParams
          const r = await rpc(`list${keyPlural}`)(
            {
              page: Number(sp.get("page")) || 1,
              pageSize: Number(q(sp, "pageSize")) || 10,
              search: sp.get("search") || "",
              sortBy: q(sp, "sortBy") || "",
              sortOrder: q(sp, "sortOrder") || "",
              ...filtersOf(e, sp),
            },
            createMetadataFromRequest(request)
          )
          return NextResponse.json({ base: r.base, data: r.data, pagination: r.pagination })
        } catch (error) {
          return fail(error, `fetching ${e.plural.toLowerCase()}`)
        }
      },
      async POST(request: NextRequest) {
        try {
          const r = await rpc(`create${key}`)(await request.json(), createMetadataFromRequest(request))
          return NextResponse.json({ base: r.base, data: r.data })
        } catch (error) {
          return fail(error, `creating ${e.singular.toLowerCase()}`)
        }
      },
    },
    item: {
      async GET(request: NextRequest, ctx: Ctx) {
        try {
          const r = await rpc(`get${key}`)(await idOf(ctx), createMetadataFromRequest(request))
          return NextResponse.json({ base: r.base, data: r.data })
        } catch (error) {
          return fail(error, `fetching ${e.singular.toLowerCase()}`)
        }
      },
      async PUT(request: NextRequest, ctx: Ctx) {
        try {
          const body = await request.json()
          const r = await rpc(`update${key}`)({ ...body, ...(await idOf(ctx)) }, createMetadataFromRequest(request))
          return NextResponse.json({ base: r.base, data: r.data })
        } catch (error) {
          return fail(error, `updating ${e.singular.toLowerCase()}`)
        }
      },
      // Deactivate, not a hard delete.
      async DELETE(request: NextRequest, ctx: Ctx) {
        try {
          const r = await rpc(`deactivate${key}`)(await idOf(ctx), createMetadataFromRequest(request))
          return NextResponse.json({ base: r.base, data: r.data })
        } catch (error) {
          return fail(error, `deactivating ${e.singular.toLowerCase()}`)
        }
      },
    },
    export: {
      async GET(request: NextRequest) {
        try {
          const sp = new URL(request.url).searchParams
          const r = await rpc(`export${keyPlural}`)(filtersOf(e, sp), createMetadataFromRequest(request))
          return bytesJson(r)
        } catch (error) {
          return fail(error, `exporting ${e.plural.toLowerCase()}`)
        }
      },
    },
    import: {
      async POST(request: NextRequest) {
        try {
          const body = await request.json()
          const r = await rpc(`import${keyPlural}`)(
            {
              fileContent: new Uint8Array(body.fileContent),
              fileName: body.fileName,
              duplicateAction: body.duplicateAction,
            },
            createMetadataFromRequest(request)
          )
          return NextResponse.json({
            base: r.base,
            successCount: r.successCount,
            skippedCount: r.skippedCount,
            updatedCount: r.updatedCount,
            failedCount: r.failedCount,
            errors: r.errors,
          })
        } catch (error) {
          return fail(error, `importing ${e.plural.toLowerCase()}`)
        }
      },
    },
    template: {
      async GET(request: NextRequest) {
        try {
          const r = await rpc(`download${key}Template`)({}, createMetadataFromRequest(request))
          return bytesJson(r)
        } catch (error) {
          return fail(error, "downloading template")
        }
      },
    },
  }
}

const ENTITIES: Record<string, Entity> = {
  lookups: { singular: "Lookup", plural: "Lookups", idField: "lookupId", filters: { category: "string" } },
  "base-colors": { singular: "BaseColor", plural: "BaseColors", idField: "baseColorId" },
  colors: { singular: "Color", plural: "Colors", idField: "colorId", filters: { baseColorId: "number" } },
  suppliers: { singular: "Supplier", plural: "Suppliers", idField: "supplierId" },
}
const HANDLERS = Object.fromEntries(Object.entries(ENTITIES).map(([k, e]) => [k, entityHandlers(e)]))

type Kind = "collection" | "item" | "export" | "import" | "template"
type FullCtx = { params: Promise<{ entity: string; id?: string }> }

/** Route-file adapter: dispatches /tqm-sample/[entity]/... to the matching entity handler. */
export function route(kind: Kind, method: "GET" | "POST" | "PUT" | "DELETE") {
  return async (request: NextRequest, ctx: FullCtx) => {
    const { entity } = await ctx.params
    const fn = (HANDLERS[entity]?.[kind] as Record<string, (r: NextRequest, c: FullCtx) => Promise<NextResponse>> | undefined)?.[method]
    if (!fn) {
      return NextResponse.json(
        { base: { isSuccess: false, statusCode: "404", message: "Not found", validationErrors: [] } },
        { status: 404 }
      )
    }
    return fn(request, ctx)
  }
}
