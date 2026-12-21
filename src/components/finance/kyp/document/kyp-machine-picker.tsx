"use client"

// Multi-select of mst_machine rows for one KYP process (max 10). Shows code + name, never the UUID.

import { useState } from "react"
import { Check, Loader2, Plus, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useMachines } from "@/hooks/finance/use-machine"
import { useDebounce } from "@/lib/hooks"
import { ActiveFilter } from "@/types/finance/machine"
import { KYP_MAX_STEP_MACHINES, type KypStepMachine } from "@/types/finance/kyp"
import { cn } from "@/lib/utils"

interface KypMachinePickerProps {
  value: KypStepMachine[]
  onChange: (value: KypStepMachine[]) => void
  label: string
  disabled?: boolean
}

export function KypMachinePicker({ value, onChange, label, disabled }: KypMachinePickerProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const debounced = useDebounce(search, 300)
  const { data, isLoading } = useMachines({ page: 1, pageSize: 50, search: debounced, activeFilter: ActiveFilter.ACTIVE_FILTER_ACTIVE })
  const machines = data?.data ?? []
  const selected = new Set(value.map((m) => m.machineId))
  const full = value.length >= KYP_MAX_STEP_MACHINES

  const toggle = (m: { machineId: string; machineCode: string; machineName: string }) => {
    if (selected.has(m.machineId)) onChange(value.filter((x) => x.machineId !== m.machineId))
    else if (!full) onChange([...value, { machineId: m.machineId, machineCode: m.machineCode, machineName: m.machineName }])
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {value.length === 0 && <span className="text-xs text-muted-foreground">No machine</span>}
      {value.map((m) => (
        <span key={m.machineId} className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs">
          <span className="font-mono">{m.machineCode || "?"}</span>
          {m.machineName && <span className="text-muted-foreground">{m.machineName}</span>}
          {!disabled && (
            <button type="button" aria-label={`Remove machine ${m.machineCode}`} className="ml-1 rounded hover:text-destructive"
              onClick={() => onChange(value.filter((x) => x.machineId !== m.machineId))}>
              <X className="h-3 w-3" />
            </button>
          )}
        </span>
      ))}
      {!disabled && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" aria-label={label} disabled={full}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Machine
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput placeholder="Search machine code or name..." value={search} onValueChange={setSearch} />
              <CommandList>
                {isLoading && (
                  <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading...
                  </div>
                )}
                <CommandEmpty>No machine matches.</CommandEmpty>
                <CommandGroup>
                  {machines.map((m) => (
                    <CommandItem key={m.machineId} value={`${m.machineCode} ${m.machineName}`} onSelect={() => toggle(m)}>
                      <Check className={cn("mr-2 h-4 w-4", selected.has(m.machineId) ? "opacity-100" : "opacity-0")} />
                      <span className="mr-2 font-mono text-xs text-muted-foreground">{m.machineCode}</span>
                      <span>{m.machineName}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}
