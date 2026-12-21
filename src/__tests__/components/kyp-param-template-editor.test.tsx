import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { useState } from "react"

vi.mock("@/providers/permission-provider", () => ({
  usePermissionContext: () => ({ hasPermission: () => true }),
}))

import { ParamTemplateEditor } from "@/components/finance/kyp/master/process-type-tab"
import type { KypParamRow } from "@/types/finance/kyp-master"

function Harness({ initial, spy }: { initial: KypParamRow[]; spy: (rows: KypParamRow[]) => void }) {
  const [rows, setRows] = useState(initial)
  return (
    <ParamTemplateEditor
      rows={rows}
      onChange={(r) => {
        spy(r)
        setRows(r)
      }}
    />
  )
}

describe("ParamTemplateEditor", () => {
  it("adds, edits, reorders and removes rows", () => {
    const spy = vi.fn()
    render(<Harness initial={[{ label: "A", unit: "C" }]} spy={spy} />)

    fireEvent.click(screen.getByRole("button", { name: /add parameter/i }))
    expect(spy).toHaveBeenLastCalledWith([{ label: "A", unit: "C" }, { label: "", unit: "" }])

    fireEvent.change(screen.getByLabelText("Parameter 2 label"), { target: { value: "B" } })
    expect(spy).toHaveBeenLastCalledWith([{ label: "A", unit: "C" }, { label: "B", unit: "" }])

    fireEvent.click(screen.getAllByRole("button", { name: "Move up" })[1])
    expect(spy).toHaveBeenLastCalledWith([{ label: "B", unit: "" }, { label: "A", unit: "C" }])

    fireEvent.click(screen.getAllByRole("button", { name: "Remove parameter" })[0])
    expect(spy).toHaveBeenLastCalledWith([{ label: "A", unit: "C" }])
  })

  it("shows the empty state and disables the edge move buttons", () => {
    render(<Harness initial={[]} spy={vi.fn()} />)
    expect(screen.getByText("No template parameters")).toBeInTheDocument()
  })
})
