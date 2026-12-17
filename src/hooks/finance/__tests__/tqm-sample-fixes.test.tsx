import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

const post = vi.fn()
const toastError = vi.fn()
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }))
vi.mock("@/lib/api", async (orig) => ({ ...(await orig<typeof import("@/lib/api")>()), apiClient: { post: (...a: unknown[]) => post(...a) } }))

import { ApiError } from "@/lib/api"
import { openDownloadTab } from "@/hooks/finance/use-tqm-sample-attachment"
import { onFail } from "@/hooks/finance/use-tqm-sample-request"
import { useCreateShipment } from "@/hooks/finance/use-tqm-sample-shipment"

afterEach(() => { vi.restoreAllMocks(); toastError.mockClear(); post.mockReset() })

describe("onFail 412", () => {
  it("shows the backend message and reloads", () => {
    const reload = vi.fn()
    onFail(new ApiError("lab trial needs a result on every variant", 412), reload)
    expect(toastError).toHaveBeenCalledWith("lab trial needs a result on every variant")
    expect(reload).toHaveBeenCalled()
  })
  it("falls back to the reload text when the message is empty", () => {
    onFail(new ApiError("", 412), vi.fn())
    expect(toastError).toHaveBeenCalledWith("Request changed - reload")
  })
})

describe("openDownloadTab", () => {
  it("opens the tab synchronously, then navigates it", async () => {
    const w = { opener: "x", location: { replace: vi.fn() }, close: vi.fn() }
    const open = vi.spyOn(window, "open").mockReturnValue(w as unknown as Window)
    const p = openDownloadTab(async () => "https://minio/file")
    expect(open).toHaveBeenCalledWith("about:blank", "_blank") // before the url resolved
    await p
    expect(w.opener).toBeNull()
    expect(w.location.replace).toHaveBeenCalledWith("https://minio/file")
  })
  it("closes the tab and toasts on error", async () => {
    const w = { opener: "x", location: { replace: vi.fn() }, close: vi.fn() }
    vi.spyOn(window, "open").mockReturnValue(w as unknown as Window)
    await openDownloadTab(async () => { throw new Error("boom") })
    expect(w.close).toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith("boom")
  })
})

describe("useCreateShipment", () => {
  it("sends recipientUserId as given", async () => {
    post.mockResolvedValue({ base: { isSuccess: true }, data: { shipmentId: 1 } })
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    const { result } = renderHook(() => useCreateShipment(), { wrapper })
    result.current.mutate({ requestId: 3, subject: "", notes: "", expectedStatus: 1, recipientUserId: "user-uuid", variantIds: [], adviceItemIds: [] })
    await waitFor(() => expect(post).toHaveBeenCalled())
    expect(post.mock.calls[0][1]).toMatchObject({ recipientUserId: "user-uuid" })
  })
})
