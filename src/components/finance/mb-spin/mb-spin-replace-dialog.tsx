"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, ChevronsUpDown, Loader2 } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { usePreviewReplaceMBSpin, useReplaceMBSpin, useMBSpins } from "@/hooks/finance/use-mb-spin"
import { cn } from "@/lib/utils"
import { ActiveFilter } from "@/types/finance/mb-head"
import type { MBSpin } from "@/types/finance/mb-spin"

interface MBSpinReplaceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mbSpin: MBSpin | null
  onSuccess?: () => void
}

// Mirrors backend mbactivesync.NormShadeLoose: UPPER(TRIM), without "-" and spaces.
const normShade = (s?: string) => (s ?? "").trim().toUpperCase().replace(/[-\s]/g, "")

const spinLabel = (s: MBSpin) =>
  [s.mbsMgtName || s.mbsMbCosting || s.mbsId, s.mbsOrionItemCode].filter(Boolean).join(" - ")

// Replace Spin (RPC PreviewReplaceMBSpin / ReplaceMBSpin): the picked spin takes over all FG
// products of `mbSpin`; `mbSpin` becomes inactive. Reversible via Un-supersede.
export function MBSpinReplaceDialog({ open, onOpenChange, mbSpin, onSuccess }: MBSpinReplaceDialogProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [target, setTarget] = useState<MBSpin | null>(null)

  const shade = mbSpin?.mbsShadeCode ?? ""
  // Server-side shade filter: every live spin of the shade, not just the first search page.
  const { data: list, isLoading: listLoading } = useMBSpins({
    shadeCode: shade,
    search: search || undefined,
    pageSize: 100,
    activeFilter: ActiveFilter.ACTIVE_FILTER_ACTIVE,
    includeSuperseded: false,
  })
  const options = useMemo(
    () =>
      (list?.data ?? []).filter(
        (s) =>
          s.mbsId !== mbSpin?.mbsId &&
          normShade(s.mbsShadeCode) === normShade(shade) &&
          (!mbSpin?.mbsMbhId || s.mbsMbhId !== mbSpin.mbsMbhId) && // backend rejects same head
          s.mbsIsActive !== false &&
          !s.supersededBySpinId
      ),
    [list, mbSpin?.mbsId, mbSpin?.mbsMbhId, shade]
  )

  const preview = usePreviewReplaceMBSpin(mbSpin?.mbsId, target?.mbsId, open)
  const replaceM = useReplaceMBSpin()

  useEffect(() => {
    if (open) {
      setTarget(null)
      setSearch("")
      replaceM.reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only on open; mutation object changes every render
  }, [open])

  const p = preview.data
  const canConfirm = !!target && !!p && !preview.isError && !preview.isFetching && !replaceM.isPending

  function confirm() {
    if (!mbSpin || !target) return
    replaceM.mutate(
      { mbsId: mbSpin.mbsId, newMbsId: target.mbsId },
      {
        onSuccess: () => {
          onSuccess?.()
          onOpenChange(false)
        },
      }
    )
  }

  const errorMessage =
    (preview.isError && (preview.error as Error)?.message) || (replaceM.isError && (replaceM.error as Error)?.message) || ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Replace MB Spin</DialogTitle>
          <DialogDescription>
            The spin you select replaces &quot;{mbSpin?.mbsMgtName}&quot; for all FG products, and this spin becomes
            inactive. You can undo this with Un-supersede.
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-4">
          <div className="space-y-1">
            <p className="text-sm font-medium">Replace with (shade {shade || "—"})</p>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" role="combobox" aria-expanded={pickerOpen} aria-label="Replace with MB spin" className="w-full justify-between font-normal">
                  {target ? (
                    <span className="truncate">{spinLabel(target)}</span>
                  ) : (
                    <span className="text-muted-foreground">Select MB spin…</span>
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                <Command shouldFilter={false}>
                  <CommandInput placeholder="Search spin…" value={search} onValueChange={setSearch} />
                  <CommandList>
                    {listLoading && (
                      <div className="text-muted-foreground flex items-center justify-center gap-2 py-6 text-sm">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                      </div>
                    )}
                    <CommandEmpty>No MB spin with the same shade.</CommandEmpty>
                    <CommandGroup>
                      {options.map((s) => (
                        <CommandItem
                          key={s.mbsId}
                          value={s.mbsId}
                          onSelect={() => {
                            setTarget(s)
                            setPickerOpen(false)
                          }}
                        >
                          <Check className={cn("mr-2 h-4 w-4", target?.mbsId === s.mbsId ? "opacity-100" : "opacity-0")} />
                          <span className="truncate">{spinLabel(s)}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {target && preview.isFetching && (
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading preview…
            </div>
          )}

          {errorMessage && (
            <Alert variant="destructive" data-testid="replace-error">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          {p && !preview.isError && (
            <div className="space-y-3" data-testid="replace-preview">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-md border p-2">
                  <p className="text-muted-foreground text-xs">Old spin (becomes inactive)</p>
                  <p className="font-medium">{p.oldSpin.spinCode}</p>
                  <p className="text-muted-foreground text-xs">Recipe {p.oldSpin.headCode}</p>
                </div>
                <div className="rounded-md border p-2">
                  <p className="text-muted-foreground text-xs">New spin</p>
                  <p className="font-medium">{p.newSpin.spinCode}</p>
                  <p className="text-muted-foreground text-xs">Recipe {p.newSpin.headCode}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="secondary">{p.totalParamRows} param row(s)</Badge>
                {p.willDeactivateHead && <Badge variant="outline">Old recipe will be deactivated</Badge>}
                {p.willDeactivateProduct && <Badge variant="outline">Old MB product will be deactivated</Badge>}
              </div>

              <div className="max-h-48 overflow-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="text-right">Param rows</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {p.affectedProducts.map((a) => (
                      <TableRow key={a.productSysId}>
                        <TableCell>{a.productCode}</TableCell>
                        <TableCell>{a.productName}</TableCell>
                        <TableCell className="text-right">{a.paramRows}</TableCell>
                        <TableCell>{a.locked && <Badge variant="outline">Locked</Badge>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {p.warnings.length > 0 && (
                <Alert>
                  <AlertTitle>Warnings</AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc pl-5">
                      {p.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={replaceM.isPending}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={!canConfirm}>
            {replaceM.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Replace
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
