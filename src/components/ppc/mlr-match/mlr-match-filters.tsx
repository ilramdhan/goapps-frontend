"use client"

import { useCallback } from "react"
import { X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DebouncedSearchInput } from "@/components/common"

import type { ListMlrEntriesParams } from "@/types/ppc/mlr-match"
import { MLR_AREA_OPTIONS, MLR_REASON_OPTIONS } from "@/types/ppc/mlr-match"

interface MlrMatchFiltersProps {
  filters: ListMlrEntriesParams
  onFiltersChange: (filters: ListMlrEntriesParams) => void
}

// Select cannot hold an empty string value, so "all" gets a sentinel.
const ALL = "ALL"

export function MlrMatchFilters({ filters, onFiltersChange }: MlrMatchFiltersProps) {
  const handleSearchChange = useCallback(
    (value: string) => onFiltersChange({ ...filters, search: value, page: 1 }),
    [filters, onFiltersChange]
  )

  const hasActiveFilters = !!(filters.search || filters.area || filters.matchReason || filters.month)

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <DebouncedSearchInput
        value={filters.search || ""}
        onValueChange={handleSearchChange}
        placeholder="Search MLR no, SO, item, lot, machine..."
        debounceMs={300}
        containerClassName="flex-1 sm:max-w-sm"
      />

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="month"
          aria-label="MLR month"
          className="w-[160px]"
          value={filters.month || ""}
          onChange={(e) => onFiltersChange({ ...filters, month: e.target.value, page: 1 })}
        />

        <Select
          value={filters.area || ALL}
          onValueChange={(v) => onFiltersChange({ ...filters, area: v === ALL ? "" : v, page: 1 })}
        >
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="Area" />
          </SelectTrigger>
          <SelectContent>
            {MLR_AREA_OPTIONS.map((o) => (
              <SelectItem key={o.value || ALL} value={o.value || ALL}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.matchReason || ALL}
          onValueChange={(v) => onFiltersChange({ ...filters, matchReason: v === ALL ? "" : v, page: 1 })}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Reason" />
          </SelectTrigger>
          <SelectContent>
            {MLR_REASON_OPTIONS.map((o) => (
              <SelectItem key={o.value || ALL} value={o.value || ALL}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            className="h-10"
            onClick={() =>
              onFiltersChange({ page: 1, pageSize: filters.pageSize, matchStatus: filters.matchStatus })
            }
          >
            <X className="mr-1 h-4 w-4" />
            Clear
          </Button>
        )}
      </div>
    </div>
  )
}
