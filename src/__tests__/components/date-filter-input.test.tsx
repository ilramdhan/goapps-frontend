/**
 * DateFilterInput: a URL-synced date filter must not push half-typed dates (Chrome emits "0002-12-18" while the
 * year is typed), only complete dates and clears. Found in the TQM first-user walkthrough (2026-12-18).
 */
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"

import { DateFilterInput } from "@/components/common/date-filter-input"

describe("DateFilterInput", () => {
  it("does not commit a date whose year is still being typed", () => {
    const onChange = vi.fn()
    render(<DateFilterInput id="d" aria-label="From" value="" onValueChange={onChange} />)
    const input = screen.getByLabelText("From") as HTMLInputElement
    for (const v of ["0002-12-18", "0020-12-18", "0202-12-18"]) fireEvent.change(input, { target: { value: v } })
    expect(onChange).not.toHaveBeenCalled()
    expect(input.value).toBe("0202-12-18")
    fireEvent.change(input, { target: { value: "2026-12-18" } })
    expect(onChange).toHaveBeenCalledExactlyOnceWith("2026-12-18")
  })

  it("commits a clear right away", () => {
    const onChange = vi.fn()
    render(<DateFilterInput id="d" aria-label="From" value="2026-12-18" onValueChange={onChange} />)
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "" } })
    expect(onChange).toHaveBeenCalledExactlyOnceWith("")
  })

  it("follows the value prop when the filter is reset from outside", () => {
    const { rerender } = render(<DateFilterInput id="d" aria-label="From" value="2026-12-18" onValueChange={vi.fn()} />)
    rerender(<DateFilterInput id="d" aria-label="From" value="" onValueChange={vi.fn()} />)
    expect((screen.getByLabelText("From") as HTMLInputElement).value).toBe("")
  })
})
