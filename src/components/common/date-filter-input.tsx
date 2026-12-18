"use client"

import { useState, type ComponentProps } from "react"

import { Input } from "@/components/ui/input"

/** A complete date the user meant: Chrome emits "0002-12-18" while the year is still being typed. */
const isComplete = (v: string) => /^(19|[2-9]\d)\d\d-\d\d-\d\d$/.test(v)

export interface DateFilterInputProps extends Omit<ComponentProps<typeof Input>, "type" | "value" | "onChange"> {
  /** YYYY-MM-DD or "". */
  value: string
  /** Called only with "" or a complete date, so a URL-synced filter never sees a half-typed year. */
  onValueChange: (value: string) => void
}

/** Native date input for filters bound to URL state. Keeps the half-typed value local until it is a real date. */
export function DateFilterInput({ value, onValueChange, ...props }: DateFilterInputProps) {
  const [draft, setDraft] = useState(value)
  const [prev, setPrev] = useState(value)
  if (value !== prev) {
    // The filter changed from outside (reset, back/forward): show it.
    setPrev(value)
    setDraft(value)
  }
  return (
    <Input
      {...props}
      type="date"
      value={draft}
      onChange={(e) => {
        const v = e.target.value
        setDraft(v)
        if (v === "" || isComplete(v)) onValueChange(v)
      }}
    />
  )
}
