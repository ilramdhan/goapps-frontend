"use client"

import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useTqmSampleLookups } from "@/hooks/finance/use-tqm-sample-master"

const NONE = "__none__"

/** Labelled select over a TQM lookup category. An already-saved code that is no longer active stays selectable. */
export function LookupSelect({ id, label, category, value, onChange, disabled, hideLabel }: {
  id: string; label: string; category: string; value: string; onChange: (v: string) => void; disabled?: boolean; hideLabel?: boolean
}) {
  const { data, isLoading } = useTqmSampleLookups({ category, activeOnly: true })
  // While loading, render no fallback item so the raw code does not flash before its label arrives.
  const hasCurrent = !value || isLoading || data.some((l) => l.code === value)
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>{label}</Label>
      <Select value={value || NONE} onValueChange={(v) => onChange(v === NONE ? "" : v)} disabled={disabled}>
        <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Select..." /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>-</SelectItem>
          {!hasCurrent && <SelectItem value={value}>{value}</SelectItem>}
          {data.map((l) => <SelectItem key={l.code} value={l.code}>{l.name || l.code}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}
