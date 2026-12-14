/**
 * Q015 UX fixes: reason dialog shows a visible required error; the action bar keeps
 * the dialog (and typed reason) open on a non-412 error; advice items keep their
 * DOM identity when an earlier item is removed.
 */
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { useState } from "react"

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const mutate = vi.fn()
vi.mock("@/hooks/finance/use-tqm-sample-request", () => ({
  useTqmSampleRequestAction: () => ({ mutate, isPending: false }),
}))
vi.mock("@/lib/hooks/use-permission", () => ({ usePermission: () => ({ roles: ["TQM_SAMPLE_APPROVER"], permissions: new Set<string>() }) }))
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ user: { userId: "boss" } }) }))
vi.mock("@/lib/tqm/request-actions", () => ({ availableActions: () => ["reject"] }))
vi.mock("@/components/tqm/sample/request/shade-field", () => ({ ShadeField: () => null }))

import { ApiError } from "@/lib/api"
import { ReasonDialog } from "@/components/tqm/sample/request/reason-dialog"
import { ActionBar } from "@/components/tqm/sample/request/action-bar"
import { AdviceItemsEditor } from "@/components/tqm/sample/request/advice-items-editor"
import { TqmSampleAdviceItem } from "@/types/finance/tqm-sample-request"
import type { TqmSampleRequest } from "@/types/finance/tqm-sample-request"

describe("ReasonDialog", () => {
  it("shows a visible error when a required reason is empty", () => {
    const onConfirm = vi.fn()
    render(<ReasonDialog open onOpenChange={() => {}} title="Reject" label="Reason" required submitText="Reject" onConfirm={onConfirm} />)
    expect(screen.queryByRole("alert")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Reject" }))
    expect(screen.getByRole("alert").textContent).toBe("Reason is required.")
    expect(onConfirm).not.toHaveBeenCalled()
  })
})

describe("ActionBar", () => {
  const req = { requestId: 1, status: 2, requester: "x" } as unknown as TqmSampleRequest
  const reject = (err: Error) => {
    mutate.mockImplementationOnce((_v, opts) => opts.onError(err))
    render(<ActionBar request={req} onEdit={() => {}} onDuplicated={() => {}} />)
    fireEvent.click(screen.getByRole("button", { name: "Reject" }))
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "bad color" } })
    fireEvent.click(screen.getAllByRole("button", { name: "Reject" }).at(-1)!)
  }

  it("keeps the dialog and typed reason on a 500", () => {
    reject(new ApiError("boom", 500))
    expect((screen.getByLabelText(/Reason/) as HTMLTextAreaElement).value).toBe("bad color")
  })

  it("closes the dialog on a 412", () => {
    reject(new ApiError("changed", 412))
    expect(screen.queryByLabelText(/Reason/)).toBeNull()
  })
})

describe("AdviceItemsEditor", () => {
  it("keeps the remaining item's DOM node when the first item is removed", () => {
    function Host() {
      const [items, setItems] = useState([
        TqmSampleAdviceItem.fromPartial({ productName: "A" }),
        TqmSampleAdviceItem.fromPartial({ productName: "B" }),
      ])
      return <AdviceItemsEditor items={items} onChange={setItems} currency="USD" />
    }
    render(<Host />)
    const second = screen.getByDisplayValue("B").closest("fieldset")
    fireEvent.click(screen.getByRole("button", { name: "Remove item 1" }))
    expect(screen.getByDisplayValue("B").closest("fieldset")).toBe(second)
  })
})
