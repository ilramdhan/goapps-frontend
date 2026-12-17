import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"

const put = vi.fn()
vi.mock("@/lib/api", async (orig) => ({ ...(await orig<typeof import("@/lib/api")>()), apiClient: { put: (...a: unknown[]) => put(...a) } }))

import { LabResultsEditor } from "../lab-results-editor"
import { TqmSampleLabTrial } from "@/types/generated/finance/v1/tqm_sample_lab"

describe("LabResultsEditor", () => {
  it("reports unsaved changes through onDirtyChange", async () => {
    put.mockResolvedValueOnce({ base: { isSuccess: true }, data: { trialId: 6, variants: [{ variantId: 92, devNo: "D1" }] } })
    const onDirty = vi.fn()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LabResultsEditor trial={TqmSampleLabTrial.fromPartial({ trialId: 6 })} onDirtyChange={onDirty} />
      </QueryClientProvider>
    )
    await waitFor(() => expect(onDirty).toHaveBeenLastCalledWith(false))
    fireEvent.click(screen.getByText("Tambah varian"))
    await waitFor(() => expect(onDirty).toHaveBeenLastCalledWith(true))
    fireEvent.change(screen.getByLabelText("Dev No * baris 1"), { target: { value: "D1" } })
    fireEvent.click(screen.getByText("Simpan hasil"))
    await waitFor(() => expect(onDirty).toHaveBeenLastCalledWith(false))
  })

  it("a second save sends the variant ids assigned by the first save", async () => {
    put.mockResolvedValueOnce({ base: { isSuccess: true }, data: { trialId: 5, variants: [{ variantId: 91, devNo: "D1" }] } })
    put.mockResolvedValueOnce({ base: { isSuccess: true }, data: { trialId: 5, variants: [{ variantId: 91, devNo: "D1" }] } })
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <LabResultsEditor trial={TqmSampleLabTrial.fromPartial({ trialId: 5 })} />
      </QueryClientProvider>
    )
    fireEvent.click(screen.getByText("Tambah varian"))
    fireEvent.change(screen.getByLabelText("Dev No * baris 1"), { target: { value: "D1" } })
    fireEvent.click(screen.getByText("Simpan hasil"))
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1))
    expect(put.mock.calls[0][1].variants[0].variantId).toBe(0)

    await waitFor(() => expect(screen.getByText("Simpan hasil")).not.toBeDisabled())
    fireEvent.click(screen.getByText("Simpan hasil"))
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2))
    expect(put.mock.calls[1][1].variants[0].variantId).toBe(91)
  })
})
