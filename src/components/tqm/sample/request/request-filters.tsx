"use client"

import { DateFilterInput, DebouncedSearchInput } from "@/components/common"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { STATUS_OPTIONS, TYPE_OPTIONS, type ListTqmSampleRequestsParams } from "@/types/finance/tqm-sample-request"

export function RequestFilters({ filters, onChange }: { filters: ListTqmSampleRequestsParams; onChange: (p: Partial<ListTqmSampleRequestsParams>) => void }) {
  const sel = (id: string, label: string, value: number | undefined, opts: { value: number; label: string }[], key: "type" | "status") => (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Select value={String(value || 0)} onValueChange={(v) => onChange({ [key]: Number(v), page: 1 })}>
        <SelectTrigger id={id} className="w-[150px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="0">All</SelectItem>
          {opts.map((o) => <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
  return (
    <div className="flex flex-wrap items-end gap-3">
      <DebouncedSearchInput value={filters.search || ""} onValueChange={(search) => onChange({ search, page: 1 })}
        placeholder="Search number, customer, product..." debounceMs={300} containerClassName="flex-1 sm:max-w-sm" />
      {sel("rf-type", "Type", filters.type, TYPE_OPTIONS, "type")}
      {sel("rf-status", "Status", filters.status, STATUS_OPTIONS, "status")}
      <div className="space-y-1">
        <Label htmlFor="rf-from" className="text-xs">Created from</Label>
        <DateFilterInput id="rf-from" value={filters.dateFrom || ""} onValueChange={(dateFrom) => onChange({ dateFrom, page: 1 })} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="rf-to" className="text-xs">Created to</Label>
        <DateFilterInput id="rf-to" value={filters.dateTo || ""} onValueChange={(dateTo) => onChange({ dateTo, page: 1 })} />
      </div>
    </div>
  )
}
