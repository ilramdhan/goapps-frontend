"use client"

// CustomerCombobox: pick an active customer from the master, or type a free-text "prospect".
// Q015 contract: <CustomerCombobox value onChange /> with value = { customerCode: string | null, customerName: string }.
// customerCode is null for a prospect (name only). Master search is server-side (the master is large).

import { useState } from "react"
import { Check, ChevronsUpDown, Loader2, UserPlus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useCustomers } from "@/hooks/finance/use-customer"
import { useDebounce } from "@/lib/hooks"
import { ActiveFilter } from "@/types/finance/customer"
import { cn } from "@/lib/utils"

export interface CustomerComboboxValue {
  customerCode: string | null
  customerName: string
}

interface CustomerComboboxProps {
  value: CustomerComboboxValue
  onChange: (value: CustomerComboboxValue) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function CustomerCombobox({ value, onChange, placeholder = "Select customer or type a prospect...", disabled, className }: CustomerComboboxProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const debounced = useDebounce(search, 300)
  const { data, isLoading } = useCustomers({ page: 1, pageSize: 20, search: debounced, activeFilter: ActiveFilter.ACTIVE_FILTER_ACTIVE })
  const customers = data?.data ?? []
  const typed = search.trim()
  const hasValue = Boolean(value.customerName || value.customerCode)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} disabled={disabled} className={cn("w-full justify-between font-normal", className)}>
          {hasValue ? (
            <span className="truncate">
              {value.customerCode ? <span className="mr-1 font-mono text-xs text-muted-foreground">{value.customerCode}</span> : <span className="mr-1 text-xs text-muted-foreground">(prospect)</span>}
              {value.customerName}
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search by code or name..." value={search} onValueChange={setSearch} />
          <CommandList>
            {isLoading && (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading...
              </div>
            )}
            <CommandEmpty>No customer matches.</CommandEmpty>
            <CommandGroup>
              {customers.map((c) => (
                <CommandItem
                  key={c.customerId}
                  value={`${c.customerCode} ${c.customerName}`}
                  onSelect={() => {
                    onChange({ customerCode: c.customerCode, customerName: c.customerName })
                    setOpen(false)
                  }}
                >
                  <Check className={cn("mr-2 h-4 w-4", value.customerCode === c.customerCode ? "opacity-100" : "opacity-0")} />
                  <span className="mr-2 font-mono text-xs text-muted-foreground">{c.customerCode}</span>
                  <span>{c.customerName}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            {typed && (
              <CommandGroup>
                <CommandItem
                  value="__prospect__"
                  onSelect={() => {
                    onChange({ customerCode: null, customerName: typed })
                    setOpen(false)
                  }}
                >
                  <UserPlus className="mr-2 h-4 w-4" />
                  Use &quot;{typed}&quot; as prospect
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
