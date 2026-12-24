"use client"

// Parameters tab on the product-master detail page.
// Lists every mst_parameter (filtered by is_period_dependent=FALSE) grouped by
// display_group, lets the responsible user fill values, and saves them in a
// single batch.

import { useCallback, useMemo, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { Loader2, Save, AlertCircle, Plus, Trash2, ArrowUp, Check, ChevronsUpDown, Copy } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  useProductRequiredParams,
  useUpsertProductParamValuesBatch,
  useMissingRequiredParams,
  useRemoveApplicableParam,
} from "@/hooks/finance/use-cost-product-parameter"
import { useMbParams } from "@/hooks/finance/use-mb-param"
import {
  getMbSpinAmbiguityState,
  getMbSpinAmbiguityMessage,
  type RequiredParamEntry,
  type UpsertParamValuePayload,
  type MBSpinCandidate,
} from "@/types/finance/cost-product-parameter"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { computeLookupFillPatches } from "./lookup-fill"
import type { LookupFillValuesResponse } from "@/types/finance/yarn-master"
import type { RemoveApplicablePreview } from "@/types/finance/lookup-master"
import { AddParameterDialog } from "./add-parameter-dialog"
import { CopyParamsDialog } from "./copy-params-dialog"
import { MasterLookupField } from "./master-lookup-field"
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

interface ParametersTabProps {
  productSysId: number
  isLocked?: boolean
  /** When set, the status/actions toolbar is portaled here (a sticky bar owned by the page). */
  toolbarSlot?: HTMLElement | null
}

export interface DraftValue {
  valueNumeric: string
  valueText: string
  valueFlag: boolean
  hasValueFlag: boolean // BOOLEAN params explicitly opt in to send the value
  dirty: boolean
  // Set only when the user picked a specific row from the MB_SPIN candidate
  // picker for an ambiguous entry — the permanent mst_mb_spin.mbs_id to save
  // as an explicit override, bypassing the ambiguity resolver on save. Never
  // derived from the loaded entry (that's valueMbSpinId, already resolved).
  mbSpinIdOverride?: string
}

function emptyDraft(entry: RequiredParamEntry): DraftValue {
  return {
    valueNumeric: entry.hasValue ? entry.valueNumeric : "",
    valueText: entry.hasValue ? entry.valueText : "",
    valueFlag: entry.hasValue ? entry.valueFlag : false,
    hasValueFlag: entry.hasValue && entry.dataType === "BOOLEAN",
    dirty: false,
  }
}

export function ProductParametersTab({ productSysId, isLocked = false, toolbarSlot }: ParametersTabProps) {
  const { data, isLoading } = useProductRequiredParams(productSysId)
  const { data: missing } = useMissingRequiredParams(productSysId)
  const upsertM = useUpsertProductParamValuesBatch()
  const removeM = useRemoveApplicableParam()
  const qc = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [copyOpen, setCopyOpen] = useState(false)

  // Remove confirm state — used when removing a MASTER_LOOKUP trigger param.
  const [removePreviewEntry, setRemovePreviewEntry] = useState<RequiredParamEntry | null>(null)
  const [removePreview, setRemovePreview] = useState<RemoveApplicablePreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [removeInProgress, setRemoveInProgress] = useState(false)

  // Edits made by the user, indexed by paramId. Unedited rows derive their
  // draft from the loaded entries via useMemo below — no useEffect needed.
  const [edits, setEdits] = useState<Record<string, DraftValue>>({})

  const drafts = useMemo<Record<string, DraftValue>>(() => {
    const out: Record<string, DraftValue> = {}
    for (const entry of data ?? []) {
      out[entry.paramId] = edits[entry.paramId] ?? emptyDraft(entry)
    }
    return out
  }, [data, edits])

  const patch = useCallback(
    (paramId: string, p: Partial<DraftValue>) => {
      setEdits((prev) => ({
        ...prev,
        [paramId]: { ...(prev[paramId] ?? drafts[paramId]), ...p, dirty: true },
      }))
    },
    [drafts],
  )

  const handleLookupChange = useCallback(
    (
      triggerParamId: string,
      selectedKey: string,
      fills: LookupFillValuesResponse | null,
    ) => {
      patch(triggerParamId, { valueText: selectedKey })
      if (!fills || !data) return

      // Overwrite (or clear) every child of this trigger with the newly
      // selected master row's values — never keep the previous row's values.
      const trigger = data.find((e) => e.paramId === triggerParamId)
      if (trigger) {
        for (const [childId, p] of computeLookupFillPatches(data, trigger.paramCode, fills)) {
          patch(childId, p)
        }
      }
      if (fills.displayLabel) {
        toast.success(`Auto-filled from: ${fills.displayLabel}`)
      }
    },
    [patch, data],
  )

  const grouped = useMemo(() => {
    const out = new Map<string, RequiredParamEntry[]>()
    for (const entry of data ?? []) {
      const key = entry.displayGroup || "General"
      if (!out.has(key)) out.set(key, [])
      out.get(key)!.push(entry)
    }
    return Array.from(out.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [data])

  const dirtyCount = Object.values(drafts).filter((d) => d.dirty).length
  const missingCount = missing?.length ?? 0

  async function handleRemoveClick(entry: RequiredParamEntry) {
    if (entry.paramCategory === "MASTER_LOOKUP") {
      setPreviewLoading(true)
      setRemovePreviewEntry(entry)
      try {
        const res = await fetch("/api/v1/finance/cost-product-parameters/applicable/remove-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productSysId, paramId: entry.paramId }),
        })
        if (res.ok) {
          const json = await res.json() as { data?: RemoveApplicablePreview }
          setRemovePreview(json.data ?? null)
        }
      } finally {
        setPreviewLoading(false)
      }
    } else {
      removeM.mutate({ productSysId, paramId: entry.paramId })
    }
  }

  async function handleRemoveWithChildren() {
    if (!removePreviewEntry) return
    setRemoveInProgress(true)
    try {
      const res = await fetch(
        "/api/v1/finance/cost-product-parameters/applicable/remove-with-children",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productSysId, paramId: removePreviewEntry.paramId }),
        },
      )
      if (!res.ok) {
        const body = (await res.json()) as { base?: { message?: string } }
        toast.error(body?.base?.message ?? "Failed to remove parameter")
        return // keep dialog open for retry
      }
      toast.success("Parameter removed")
      await qc.invalidateQueries({ queryKey: ["finance", "cost-product-parameter"] })
      setRemovePreviewEntry(null)
      setRemovePreview(null)
    } catch {
      toast.error("Failed to remove parameter")
    } finally {
      setRemoveInProgress(false)
    }
  }

  async function handleSave() {
    if (!data) return
    const values: UpsertParamValuePayload[] = []
    for (const entry of data) {
      const d = drafts[entry.paramId]
      if (!d?.dirty) continue
      const v: UpsertParamValuePayload = { productSysId, paramId: entry.paramId }
      if (d.mbSpinIdOverride) {
        v.mbSpinIdOverride = d.mbSpinIdOverride
      }
      switch (entry.dataType) {
        case "NUMBER":
          if (d.valueNumeric.trim() === "") continue
          v.valueNumeric = d.valueNumeric.trim()
          break
        case "TEXT":
          if (d.valueText.trim() === "") continue
          v.valueText = d.valueText.trim()
          break
        case "BOOLEAN":
          v.valueFlag = d.valueFlag
          v.hasValueFlag = true
          break
      }
      values.push(v)
    }
    if (values.length === 0) return
    await upsertM.mutateAsync({ productSysId, values })
    setEdits({})
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading parameters…
      </div>
    )
  }

  if (!data || data.length === 0) {
    return (
      <>
        <div className="rounded border border-dashed py-10 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            No parameters are applicable to this product yet.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCopyOpen(true)} disabled={isLocked}>
              <Copy className="h-4 w-4 mr-1" /> Copy from product
            </Button>
            <Button onClick={() => setAddOpen(true)} size="sm" disabled={isLocked}>
              <Plus className="h-4 w-4 mr-1" /> Add parameter
            </Button>
          </div>
        </div>
        {copyOpen && <CopyParamsDialog productSysId={productSysId} onOpenChange={setCopyOpen} />}
        <AddParameterDialog
          productSysId={productSysId}
          open={addOpen}
          onOpenChange={setAddOpen}
        />
      </>
    )
  }

  const toolbarEl = (
  <div className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {missingCount > 0 ? (
        <Badge variant="destructive" className="gap-1">
          <AlertCircle className="h-3 w-3" />
          Missing {missingCount} required
        </Badge>
      ) : (
        <Badge variant="default">All required params filled</Badge>
      )}
      <span className="text-xs text-muted-foreground">{data.length} parameters</span>
      {dirtyCount > 0 && (
        <span className="text-xs text-orange-600">{dirtyCount} unsaved change(s)</span>
      )}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setCopyOpen(true)}
        disabled={isLocked || dirtyCount > 0}
        title={dirtyCount > 0 ? "Save your unsaved changes first; they would hide the copied values" : undefined}
      >
        <Copy className="h-4 w-4 mr-1" /> Copy from product
      </Button>
      <Button variant="outline" size="sm" onClick={() => setAddOpen(true)} disabled={isLocked}>
        <Plus className="h-4 w-4 mr-1" /> Add parameter
      </Button>
      <Button onClick={handleSave} disabled={dirtyCount === 0 || upsertM.isPending || isLocked}>
        {upsertM.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin mr-2" />
        ) : (
          <Save className="h-4 w-4 mr-2" />
        )}
        Save changes
      </Button>
    </div>
  </div>
  )
  const toolbar: ReactNode = toolbarSlot ? createPortal(toolbarEl, toolbarSlot) : toolbarEl

  return (
    <div className="space-y-4">
      {toolbar}

      {grouped.map(([group, entries]) => (
        <Card key={group}>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">{group}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {entries.map((entry) => {
              const draft = drafts[entry.paramId]
              if (!draft) return null
              return (
                <ParamRow
                  key={entry.paramId}
                  entry={entry}
                  draft={draft}
                  onChange={patch}
                  onRemove={() => handleRemoveClick(entry)}
                  removing={removeM.isPending || previewLoading}
                  allEntries={data}
                  allDrafts={drafts}
                  onLookupChange={handleLookupChange}
                  disabled={isLocked}
                  productSysId={productSysId}
                />
              )
            })}
          </CardContent>
        </Card>
      ))}

      <AddParameterDialog
        productSysId={productSysId}
        open={addOpen}
        onOpenChange={setAddOpen}
      />

      {copyOpen && <CopyParamsDialog productSysId={productSysId} onOpenChange={setCopyOpen} />}

      <ConfirmDialog
        open={!!removePreviewEntry}
        onOpenChange={(v) => {
          if (!v) {
            setRemovePreviewEntry(null)
            setRemovePreview(null)
          }
        }}
        title={`Remove ${removePreviewEntry?.paramName ?? ""}?`}
        description={
          removePreview?.children.length
            ? `This will also remove ${removePreview.children.length} child param(s): ${removePreview.children.map((c) => c.paramName).join(", ")}. Any filled values will be lost.`
            : "This parameter will be removed from this product."
        }
        confirmText="Remove All"
        variant="destructive"
        isLoading={previewLoading || removeInProgress}
        onConfirm={handleRemoveWithChildren}
      />
    </div>
  )
}

interface ParamRowProps {
  entry: RequiredParamEntry
  draft: DraftValue
  onRemove: () => void
  removing: boolean
  onChange: (paramId: string, p: Partial<DraftValue>) => void
  allEntries?: RequiredParamEntry[]
  allDrafts?: Record<string, DraftValue>
  onLookupChange?: (triggerParamId: string, selectedKey: string, fills: LookupFillValuesResponse | null) => void
  disabled?: boolean
  productSysId?: number
}

/**
 * Read-only hint for a param whose backend row carries a display_value (MB_SP_DYE
 * on SUPERBA products: the Superba colour name). Purely presentational: the
 * stored value and the draft/dirty state are untouched.
 */
/** filled_by markers written by the backend shade-driven MB source auto-fill. */
export function isAutoMbSourceFill(filledBy: string | undefined): boolean {
  return filledBy === "auto_mb_source" || filledBy === "backfill_mb_source_000569"
}

/**
 * Label for a lookup value that is not one of the lookup's options (Superba
 * shade code in MB_SP_CODE): "SHADE — colour" using the same product's
 * MB_SP_DYE, else the bare code when the backend auto-attached it.
 */
export function unlistedLookupLabel(
  entry: RequiredParamEntry,
  draft: DraftValue,
  allEntries: RequiredParamEntry[] | undefined,
  allDrafts: Record<string, DraftValue> | undefined,
): string | undefined {
  if (entry.paramCode !== "MB_SP_CODE" || !draft.valueText) return undefined
  const dyeEntry = allEntries?.find((e) => e.paramCode === "MB_SP_DYE")
  const dye = (dyeEntry && (allDrafts?.[dyeEntry.paramId]?.valueText || dyeEntry.displayValue || dyeEntry.valueText)) || ""
  if (dye) return `${draft.valueText} — ${dye}`
  return isAutoMbSourceFill(entry.filledBy) ? draft.valueText : undefined
}

export function SuperbaDisplayHint({ value }: { value: string }) {
  return (
    <p
      className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"
      data-testid="param-display-value"
    >
      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]" title="from Superba Cost SP master">
        Superba
      </Badge>
      <span className="font-medium text-foreground">{value}</span>
    </p>
  )
}

function ParamRow({ entry, draft, onChange, onRemove, removing, allEntries, allDrafts, onLookupChange, disabled, productSysId }: ParamRowProps) {
  const mbSpinState = getMbSpinAmbiguityState(entry)

  return (
    <div className="grid grid-cols-12 gap-3 items-start">
      <div className="col-span-5">
        <Label className="text-sm font-medium flex items-center gap-2">
          {entry.paramName}
          {entry.isRequiredForCosting && (
            <span className="text-xs text-red-500 font-bold">*</span>
          )}
        </Label>
        <div className="text-xs text-muted-foreground space-y-0.5 mt-0.5">
          <div>
            <span className="font-mono">{entry.paramCode}</span>
            {entry.uomCode && <span> · {entry.uomCode}</span>}
            <span> · {entry.dataType}</span>
            {entry.lookupMasterCode && (
              <span className="text-amber-600"> · LOOKUP({entry.lookupMasterCode})</span>
            )}
          </div>
          {mbSpinState === "ambiguous" && entry.mbSpinCandidates.length > 0 ? (
            <div className="pt-0.5">
              <MbSpinCandidatePicker
                entry={entry}
                draft={draft}
                onChange={onChange}
                disabled={disabled}
              />
              <p className="mt-1 text-[11px] normal-case tracking-normal text-muted-foreground">
                {getMbSpinAmbiguityMessage(mbSpinState, entry.mbSpinCandidateCount)}
              </p>
            </div>
          ) : (
            mbSpinState && (
              <div className="pt-0.5">
                <Badge variant="destructive" className="gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {mbSpinState === "ambiguous" ? "Pilih varian" : "Kode tidak ditemukan"}
                </Badge>
                <p className="mt-1 text-[11px] normal-case tracking-normal text-muted-foreground">
                  {getMbSpinAmbiguityMessage(mbSpinState, entry.mbSpinCandidateCount)}
                </p>
              </div>
            )
          )}
          {entry.ownerDepartment && (
            <div className="text-[10px] uppercase tracking-wide">
              Owner: {entry.ownerDepartment}
            </div>
          )}
        </div>
      </div>
      <div className="col-span-6">
        {renderValueInput(entry, draft, onChange, allEntries, onLookupChange, disabled, productSysId, allDrafts)}
        {entry.displayValue && <SuperbaDisplayHint value={entry.displayValue} />}
        {isAutoMbSourceFill(entry.filledBy) && !draft.dirty && (
          <Badge
            variant="outline"
            className="mt-1 px-1.5 py-0 text-[10px]"
            title="Filled automatically from this product's shade (MB Spin or Superba Cost SP)"
            data-testid="param-auto-badge"
          >
            Auto (shade)
          </Badge>
        )}
      </div>
      <div className="col-span-1 text-right">
        {entry.lookupFillGroupCode ? (
          /* Child params are managed via their parent — no individual delete */
          <Button
            size="icon"
            variant="ghost"
            title={`Managed by ${entry.lookupFillGroupCode} — remove that param to remove all children`}
            disabled
            className="cursor-not-allowed opacity-30"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            size="icon"
            variant="ghost"
            title="Remove parameter from this product"
            disabled={removing || disabled}
            onClick={onRemove}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        )}
      </div>
    </div>
  )
}

// MbSpinCandidatePicker renders in place of the plain "Pilih varian" badge
// when the backend has surfaced the full ambiguous-candidate list
// (entry.mbSpinCandidates). Picking a row sets mbSpinIdOverride on the draft
// — the permanent mst_mb_spin.mbs_id — which handleSave forwards verbatim so
// the backend saves it directly, bypassing the ambiguity resolver entirely
// for this save (see UpsertCommand.MBSpinIDOverride on the backend).
// valueText is left untouched: it already carries the shared ORION code that
// made this row ambiguous in the first place.
function MbSpinCandidatePicker({
  entry,
  draft,
  onChange,
  disabled,
}: {
  entry: RequiredParamEntry
  draft: DraftValue
  onChange: (paramId: string, p: Partial<DraftValue>) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const picked = draft.mbSpinIdOverride
    ? entry.mbSpinCandidates.find((c) => c.mbsId === draft.mbSpinIdOverride)
    : undefined

  function handlePick(candidate: MBSpinCandidate) {
    setOpen(false)
    onChange(entry.paramId, { mbSpinIdOverride: candidate.mbsId })
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={picked ? "outline" : "destructive"}
          size="sm"
          className="h-6 gap-1 px-2 text-[11px] font-normal normal-case tracking-normal"
          disabled={disabled}
        >
          {picked ? (
            <Check className="h-3 w-3" />
          ) : (
            <AlertCircle className="h-3 w-3" />
          )}
          {picked ? `Varian dipilih: ${picked.orionItemCode || picked.mgtName}` : "Pilih varian"}
          <ChevronsUpDown className="h-3 w-3 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[340px] p-0" align="start">
        <div className="max-h-72 overflow-y-auto p-1">
          {entry.mbSpinCandidates.map((c) => (
            <button
              key={c.mbsId}
              type="button"
              onClick={() => handlePick(c)}
              className={cn(
                "flex w-full flex-col items-start gap-0.5 rounded-sm px-2 py-1.5 text-left text-xs hover:bg-accent",
                draft.mbSpinIdOverride === c.mbsId && "bg-accent",
              )}
            >
              <div className="flex w-full items-center gap-1.5">
                <Check
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    draft.mbSpinIdOverride === c.mbsId ? "opacity-100" : "opacity-0",
                  )}
                />
                <span className="truncate font-medium">{c.mgtName || c.orionItemCode || "—"}</span>
              </div>
              <div className="ml-5 flex w-full flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                <span className="truncate">Kode: {c.orionItemCode || "—"}</span>
                <span className="truncate">Denier: {c.denier || "—"}</span>
                <span className="truncate">
                  Filament: {c.hasFilament ? c.filament : "—"}
                </span>
                <span className="truncate">LDR Rencana (%): {c.ldrPrsn || "—"}</span>
                <span className="truncate">LDR Aktual (%): {c.runLdrPct || "—"}</span>
                {c.status && <span className="truncate">Status: {c.status}</span>}
              </div>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// MB_THROUGHPUT/MB_NO_PROCESS store a resolved NUMERIC magnitude (frozen from an
// mst_mb_param picklist option during MB Recipe auto-gen) but have no metadata marking
// them as picklist-backed. This map lets the UI render a dropdown for just these two,
// while still reading/writing the plain numeric value — same wire format as any other
// NUMBER param, no calc-engine or schema changes involved.
const MB_PICKLIST_PARAM_CODES: Record<string, string> = {
  MB_THROUGHPUT: "THROUGHPUT_PER_HOUR",
  MB_NO_PROCESS: "NO_OF_PROCESS",
}

function MbPicklistNumberField({
  entry,
  draft,
  mbpCode,
  onChange,
  disabled,
}: {
  entry: RequiredParamEntry
  draft: DraftValue
  mbpCode: string
  onChange: (paramId: string, p: Partial<DraftValue>) => void
  disabled?: boolean
}) {
  const { data, isLoading } = useMbParams({ pageSize: 100 })
  const mbParam = data?.items.find((p) => p.code === mbpCode)
  const options = mbParam?.options ?? []
  const selected = options.find((o) => o.numericValue === draft.valueNumeric)

  if (isLoading) {
    return (
      <div className="flex h-9 w-full items-center gap-2 rounded-md border border-input px-3 text-sm text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading options…
      </div>
    )
  }

  return (
    <Select
      value={selected?.code ?? ""}
      onValueChange={(code) => {
        const opt = options.find((o) => o.code === code)
        if (opt) onChange(entry.paramId, { valueNumeric: opt.numericValue })
      }}
      disabled={disabled}
    >
      <SelectTrigger className="w-full">
        <SelectValue placeholder={`Select ${entry.paramName}…`} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.mbpoId} value={o.code}>
            {o.code} — {o.numericValue}
            {mbParam?.unit ? ` ${mbParam.unit}` : ""}
            {o.description ? ` (${o.description})` : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function renderValueInput(
  entry: RequiredParamEntry,
  draft: DraftValue,
  onChange: (paramId: string, p: Partial<DraftValue>) => void,
  allEntries?: RequiredParamEntry[],
  onLookupChange?: (triggerParamId: string, selectedKey: string, fills: LookupFillValuesResponse | null) => void,
  disabled?: boolean,
  productSysId?: number,
  allDrafts?: Record<string, DraftValue>,
) {
  if (entry.paramCategory === "CALCULATED" && entry.machineDefaultValue) {
    return (
      <div className="space-y-1">
        <Input
          type="number"
          step="any"
          aria-label={entry.paramName}
          value={draft.valueNumeric}
          placeholder={entry.machineDefaultValue}
          onChange={(e) => onChange(entry.paramId, { valueNumeric: e.target.value })}
          disabled={disabled}
        />
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] text-muted-foreground">
            Machine default: {entry.machineDefaultValue} — formula skipped for this machine
          </p>
          {draft.valueNumeric !== entry.machineDefaultValue && (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0 text-[10px]"
              onClick={() => onChange(entry.paramId, { valueNumeric: entry.machineDefaultValue })}
              disabled={disabled}
            >
              Reset to default
            </Button>
          )}
        </div>
      </div>
    )
  }

  if (entry.paramCategory === "CALCULATED") {
    return (
      <div className="rounded border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        Calculated by engine — value is filled automatically during costing.
      </div>
    )
  }

  // OIL_RATE is a fill-group child of OIL_NAME, but unlike other auto-filled
  // children its stored numeric value is stale by design (D5/D9/D14): the
  // calc engine resolves the actual rate per period (CR → SR → PR cascade),
  // so showing the last-saved number here would mislead the user into
  // thinking it's live. Render a hint instead — never the numeric value.
  if (entry.lookupFillGroupCode && entry.paramCode === "OIL_RATE") {
    const oilNameEntry = allEntries?.find((e) => e.paramCode === "OIL_NAME")
    const oilNameValue =
      (oilNameEntry ? allDrafts?.[oilNameEntry.paramId]?.valueText : undefined) ||
      oilNameEntry?.valueText ||
      undefined
    return (
      <div className="flex h-9 w-full items-center rounded-md border border-dashed border-input bg-muted/40 px-3 text-xs text-muted-foreground">
        Follows RM group{" "}
        <span className="mx-1 font-mono font-medium text-foreground">
          {oilNameValue || "(OIL_NAME not set)"}
        </span>{" "}
        per calc period (CR→SR→PR) — resolved by engine
      </div>
    )
  }

  // Child params are auto-filled by their MASTER_LOOKUP trigger — render as read-only.
  if (entry.lookupFillGroupCode) {
    const displayValue = draft.valueNumeric || draft.valueText
    return (
      <div className="space-y-1">
        <div
          className={cn(
            "flex h-9 w-full items-center rounded-md border border-input bg-muted/50 px-3 text-sm",
            !displayValue ? "text-muted-foreground italic" : "",
          )}
        >
          {displayValue || "—"}
        </div>
        <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <ArrowUp className="h-3 w-3" />
          auto-filled from{" "}
          <span className="font-mono font-medium">{entry.lookupFillGroupCode}</span>
        </p>
      </div>
    )
  }

  const mbpCode = MB_PICKLIST_PARAM_CODES[entry.paramCode]
  if (mbpCode) {
    return (
      <MbPicklistNumberField
        entry={entry}
        draft={draft}
        mbpCode={mbpCode}
        onChange={onChange}
        disabled={disabled}
      />
    )
  }

  if (entry.lookupMasterCode) {
    if (onLookupChange && allEntries) {
      return (
        <MasterLookupField
          entry={entry}
          draft={draft}
          allEntries={allEntries}
          onChangeLookup={onLookupChange}
          disabled={disabled}
          productSysId={productSysId}
          unlistedLabel={unlistedLookupLabel(entry, draft, allEntries, allDrafts)}
        />
      )
    }
    // Fallback (should not happen in practice)
    return (
      <Input
        value={draft.valueText}
        placeholder={`Select ${entry.lookupMasterCode}…`}
        onChange={(e) => onChange(entry.paramId, { valueText: e.target.value })}
        disabled={disabled}
      />
    )
  }

  switch (entry.dataType) {
    case "NUMBER":
      return (
        <Input
          type="number"
          step="any"
          value={draft.valueNumeric}
          onChange={(e) => onChange(entry.paramId, { valueNumeric: e.target.value })}
          disabled={disabled}
        />
      )
    case "TEXT":
      return (
        <Input
          value={draft.valueText}
          onChange={(e) => onChange(entry.paramId, { valueText: e.target.value })}
          disabled={disabled}
        />
      )
    case "BOOLEAN":
      return (
        <div className="flex items-center gap-2">
          <Switch
            checked={draft.valueFlag}
            onCheckedChange={(v) =>
              onChange(entry.paramId, { valueFlag: v, hasValueFlag: true })
            }
            disabled={disabled}
          />
          <span className="text-xs text-muted-foreground">
            {draft.valueFlag ? "TRUE" : "FALSE"}
          </span>
        </div>
      )
    default:
      return (
        <div className="text-xs text-red-600">Unsupported data_type: {entry.dataType}</div>
      )
  }
}
