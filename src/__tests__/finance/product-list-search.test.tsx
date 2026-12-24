import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, renderHook, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { NextRequest } from "next/server"
import { createElement, type ReactNode } from "react"

const { nav, listSpy, exportSpy, exportEntitySpy, toastError, listRpc } = vi.hoisted(() => ({
  nav: { query: "", replace: vi.fn(), push: vi.fn() },
  listSpy: vi.fn(),
  exportSpy: vi.fn(),
  exportEntitySpy: vi.fn(),
  toastError: vi.fn(),
  listRpc: vi.fn(),
}))
let items: { productSysId: number }[] = []

vi.mock("next/navigation", () => {
  let cache: { q: string; params: URLSearchParams } | undefined
  return {
    useRouter: () => ({ replace: nav.replace, push: nav.push }),
    usePathname: () => "/finance/product-master",
    useSearchParams: () => {
      if (cache?.q !== nav.query) cache = { q: nav.query, params: new URLSearchParams(nav.query) }
      return cache.params
    },
  }
})
vi.mock("sonner", () => ({ toast: { error: toastError, success: vi.fn() } }))
vi.mock("@/hooks/finance/use-cost-product-master", () => ({
  costProductMasterKeys: { all: ["pm"] },
  useCostProductMasterCounts: () => ({ data: undefined, isLoading: false }),
  useCostProductMasters: (params: unknown) => {
    listSpy(params)
    return { data: { items }, isLoading: false }
  },
}))
vi.mock("@/hooks/finance/use-cost-import", () => ({ useExportData: () => ({ exportEntity: exportEntitySpy, loading: false }) }))
vi.mock("@/hooks/finance/use-shade", () => ({
  useShades: () => ({ data: { data: [{ shadeId: "1", shadeCode: "S1", shadeName: "Red" }] }, isLoading: false }),
}))
vi.mock("@/services/finance/cost-import-api", () => ({ exportBulkProductRouting: exportSpy }))
vi.mock("@/providers/permission-provider", () => ({ usePermissionContext: () => ({ hasPermission: () => false }) }))
vi.mock("@/components/finance/cost-product-master", () => {
  const Stub = () => null
  return {
    BulkEditParamsDialog: Stub, BulkEditParamsToolbar: Stub, BulkProductParamJobProgressDialog: Stub,
    DeactivateProductMasterDialog: Stub, DuplicateProductDialog: Stub, ProductDetailDrawer: Stub,
    DeleteProductMasterDialog: Stub,
    ProductMasterFormDialog: Stub, ProductMasterTable: Stub, SyncFromMasterButton: Stub,
    useProductMasterTableColumns: () => ({ columns: [], visibility: {}, toggle: vi.fn(), setAll: vi.fn(), reset: vi.fn() }),
  }
})
vi.mock("@/components/finance/cost-product-master/product-etl-dialog", () => ({ ProductEtlDialog: () => null }))
vi.mock("@/components/finance/costing/bulk-import-dialog", () => ({ BulkImportDialog: () => null }))
vi.mock("@/components/finance/costing/import-dialog", () => ({ ImportDialog: () => null }))
vi.mock("@/components/finance/comboboxes", () => ({
  ProductTypeMultiCombobox: () => null,
  ShadeMultiCombobox: () => null,
  RmGroupMultiCombobox: () => null,
}))
vi.mock("@/lib/grpc", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/grpc")>()),
  createMetadataFromRequest: () => ({}),
  getCostProductMasterClient: () => ({ listCostProductMasters: listRpc }),
}))

import ProductMasterPage from "@/app/(dashboard)/finance/product-master/product-master-page-client"
import { GET } from "@/app/api/v1/finance/cost-product-masters/route"
import { ShadeMultiCombobox } from "@/components/finance/comboboxes/shade-multi-combobox"
import { filterToSyncScope } from "@/components/finance/lookup-sync/scope"
import { LookupSyncScope } from "@/types/generated/finance/v1/cost_product_lookup_sync"

function renderPage(query: string) {
  nav.query = query
  const client = new QueryClient()
  render(createElement(QueryClientProvider, { client }, createElement(ProductMasterPage)))
}
const replacedParams = () => new URLSearchParams(String(nav.replace.mock.calls.at(-1)?.[0]).split("?")[1] ?? "")

async function bulkExport() {
  const user = userEvent.setup()
  await user.click(screen.getByRole("button", { name: "Export" }))
  await user.click(await screen.findByText("Export Produk + Routing"))
}

beforeEach(() => {
  vi.clearAllMocks()
  items = []
  exportSpy.mockResolvedValue({ jobId: 1 })
  Element.prototype.scrollIntoView = vi.fn()
})

describe("product master list filters", () => {
  it("passes URL state, including the code arrays, to the list query", () => {
    renderPage("search=a&productTypeIds=1,2&shadeCodes=S1,%20S2,&rmGroupCodes=G1&activeFilter=all&page=3")
    expect(listSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: "a", productTypeIds: [1, 2], shadeCodes: ["S1", "S2"], rmGroupCodes: ["G1"], activeFilter: "all", page: 3,
      }),
    )
  })

  it("Clear resets filters and page but keeps sort and page size", async () => {
    renderPage("search=a&shadeCodes=S1&rmGroupCodes=G1&activeFilter=all&page=3&pageSize=50&sortBy=productName&sortOrder=desc")
    await userEvent.click(screen.getByRole("button", { name: "Clear" }))
    expect(Object.fromEntries(replacedParams())).toEqual({ pageSize: "50", sortBy: "productName", sortOrder: "desc" })
  })

  it("hides Clear on default filters", () => {
    renderPage("sortBy=productName&page=2")
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument()
  })

  it("consumes erpItemCode into search and keeps createFromErp", () => {
    renderPage("erpItemCode=IT%201&createFromErp=IT2&page=4")
    expect(nav.replace).toHaveBeenCalledTimes(1)
    expect(Object.fromEntries(replacedParams())).toEqual({ search: "IT 1", createFromErp: "IT2" })
  })

  it.each(["search=a", "productTypeIds=1", "shadeCodes=S1", "rmGroupCodes=G1"])(
    "bulk export with %s and no rows exports nothing",
    async (query) => {
      renderPage(query)
      await bulkExport()
      expect(toastError).toHaveBeenCalled()
      expect(exportSpy).not.toHaveBeenCalled()
    },
  )

  it("bulk export sends visible ids when filtered, none when unfiltered", async () => {
    items = [{ productSysId: 7 }]
    renderPage("shadeCodes=S1")
    await bulkExport()
    await waitFor(() => expect(exportSpy).toHaveBeenLastCalledWith({ productSysIds: [7] }))
  })

  it("product export follows the search and status filters", async () => {
    renderPage("search=%20PTY0002498&activeFilter=all")
    const user = userEvent.setup()
    await user.click(screen.getByRole("button", { name: "Export" }))
    await user.click(await screen.findByText("Export Produk"))
    expect(exportEntitySpy).toHaveBeenCalledWith("product_master", { search: "PTY0002498", activeFilter: "all" })
  })

  it("unfiltered bulk export still exports everything", async () => {
    renderPage("")
    await bulkExport()
    await waitFor(() => expect(exportSpy).toHaveBeenLastCalledWith({ productSysIds: undefined }))
  })
})

describe("product master list transport", () => {
  it("hook sends code arrays as CSV", async () => {
    const { useCostProductMasters } = await vi.importActual<typeof import("@/hooks/finance/use-cost-product-master")>(
      "@/hooks/finance/use-cost-product-master",
    )
    const fetchMock = vi.fn().mockResolvedValue({ json: async () => ({ data: [] }) })
    vi.stubGlobal("fetch", fetchMock)
    const client = new QueryClient()
    renderHook(() => useCostProductMasters({ search: " a ", shadeCodes: ["S1", "S2"], rmGroupCodes: ["G1"] }), {
      wrapper: ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children),
    })
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const qs = new URL(fetchMock.mock.calls[0][0], "http://x").searchParams
    expect([qs.get("shadeCodes"), qs.get("rmGroupCodes")]).toEqual(["S1,S2", "G1"])
    expect(qs.get("search")).toBe("a")
    vi.unstubAllGlobals()
  })

  it("BFF maps CSV and snake_case aliases, always sending arrays", async () => {
    listRpc.mockResolvedValue({ base: {}, data: [] })
    await GET(new NextRequest("http://x/api?shadeCodes=S1,%20,S2%20&rm_group_codes=G1&shadeCode=L"))
    expect(listRpc.mock.calls[0][0]).toMatchObject({ shadeCodes: ["S1", "S2"], rmGroupCodes: ["G1"], shadeCode: "L" })
    await GET(new NextRequest("http://x/api"))
    expect(listRpc.mock.calls[1][0]).toMatchObject({ shadeCodes: [], rmGroupCodes: [] })
  })

  it("sync scope carries the new filters through the BFF normalization", () => {
    const scope = filterToSyncScope({ shadeCodes: ["S1"], rmGroupCodes: ["G1"] })
    expect(scope).toEqual({ filter: { shadeCodes: ["S1"], rmGroupCodes: ["G1"] } })
    const decoded = LookupSyncScope.decode(LookupSyncScope.encode(LookupSyncScope.fromPartial(scope)).finish())
    expect(decoded.filter).toMatchObject({ shadeCodes: ["S1"], rmGroupCodes: ["G1"] })
    expect(filterToSyncScope({ shadeCodes: [], rmGroupCodes: [] })).toEqual({ filter: {} })
  })
})

describe("ShadeMultiCombobox custom codes", () => {
  async function open(props: { value?: string[]; allowCustom?: boolean }) {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(createElement(ShadeMultiCombobox, { value: [], onChange, ...props }))
    await user.click(screen.getByRole("combobox"))
    return { user, onChange }
  }
  const input = () => screen.getByPlaceholderText("Search by shade code or name…")

  it("adds typed codes upper-cased, split on commas", async () => {
    const { user, onChange } = await open({ allowCustom: true })
    await user.type(input(), " xy9 ,zz")
    await user.click(screen.getByText('Use "XY9", "ZZ"'))
    expect(onChange).toHaveBeenCalledWith(["XY9", "ZZ"])
  })

  it("lets a selected code outside the results be removed", async () => {
    const { user, onChange } = await open({ allowCustom: true, value: ["OLD1", "S1"] })
    await user.click(screen.getByRole("option", { name: "OLD1" }))
    expect(onChange).toHaveBeenCalledWith(["S1"])
  })

  it("offers nothing for an exact match or without allowCustom", async () => {
    const { user } = await open({ allowCustom: true })
    await user.type(input(), "s1")
    expect(screen.queryByText(/^Use "/)).not.toBeInTheDocument()
  })

  it("is off by default", async () => {
    const { user } = await open({})
    await user.type(input(), "xy9")
    expect(screen.queryByText(/^Use "/)).not.toBeInTheDocument()
  })
})
