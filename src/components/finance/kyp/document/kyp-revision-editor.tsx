"use client"

// Editor for one KYP revision (header, raw materials, processes, final/packing, notes).
// DRAFT: editable, Save replaces the whole content (KD-03). RELEASED/SUPERSEDED: same layout, read-only.
// Master lists come in as props so the editor stays testable; KypRevisionPanel loads them.

import { useEffect, useMemo, useState } from "react"
import { Loader2, Save, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { CustomerCombobox } from "@/components/finance/customer/customer-combobox"
import { KypField, KypSelect } from "./kyp-fields"
import { KypMaterialsEditor } from "./kyp-materials-editor"
import { KypStepsEditor } from "./kyp-steps-editor"
import { KypFlowChart } from "../flow"
import { applyFlowMove } from "../flow/kyp-flow-layout"
import {
  KYP_MAX_CUSTOMER_NAME_LEN,
  buildSaveRevisionPayload,
  removeMaterial,
  revisionToEditorState,
  validateKypEditor,
  type KypEditorState,
  type KypRevision,
  type SaveRevisionRequest,
} from "@/types/finance/kyp"
import type { KypClassification, KypMaterialType, KypProcessType } from "@/types/generated/finance/v1/kyp_master"

export interface KypRevisionEditorProps {
  revision: KypRevision
  readOnly: boolean
  classifications: KypClassification[]
  materialTypes: KypMaterialType[]
  processTypes: KypProcessType[]
  saving?: boolean
  /** Resolves when the save succeeded (the editor then shows the server state); rejects on failure. */
  onSave?: (payload: SaveRevisionRequest) => Promise<unknown>
  onDirtyChange?: (dirty: boolean) => void
}

export function KypRevisionEditor({
  revision, readOnly, classifications, materialTypes, processTypes, saving, onSave, onDirtyChange,
}: KypRevisionEditorProps) {
  const initial = useMemo(() => revisionToEditorState(revision), [revision])
  const [state, setState] = useState<KypEditorState>(initial)
  const [error, setError] = useState<string | null>(null)

  // A new server copy (after save or refetch) replaces the local state.
  const [shown, setShown] = useState(initial)
  if (shown !== initial) {
    setShown(initial)
    setState(initial)
    setError(null)
  }

  const dirty = useMemo(() => JSON.stringify(state) !== JSON.stringify(initial), [state, initial])
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])

  // Warn before leaving the page (reload, close tab, external link) with unsaved changes.
  useEffect(() => {
    if (!dirty || readOnly) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty, readOnly])

  const serverNames = useMemo(() => new Map(revision.materials.map((m) => [m.refKey, m.materialDisplayName])), [revision])

  const h = state.header
  const setHeader = (p: Partial<KypEditorState["header"]>) => setState((s) => ({ ...s, header: { ...s.header, ...p } }))

  const classOptions = classifications
    .filter((c) => c.isActive || c.code === h.classificationCode)
    .map((c) => ({ value: c.code, label: c.isActive ? c.name : `${c.name} (inactive)` }))

  const save = async () => {
    const msg = validateKypEditor(state)
    setError(msg)
    if (msg || !onSave) return
    try {
      await onSave(buildSaveRevisionPayload(revision.kypId, revision.revNo, state))
    } catch {
      // The hook shows the toast; keep the user's edits.
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Header</CardTitle>
          <CardDescription>Product name is the KYP name ({revision.kypName}).</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-12">
            <KypField label="Classification" className="col-span-2 sm:col-span-1 lg:col-span-4">
              <KypSelect aria-label="Classification" value={h.classificationCode} placeholder="-" disabled={readOnly}
                options={classOptions} onValueChange={(v) => setHeader({ classificationCode: v })} />
            </KypField>
            <KypField label="Development date" htmlFor="kyp-dev-date" className="col-span-2 sm:col-span-1 lg:col-span-3">
              <Input id="kyp-dev-date" type="date" value={h.developmentDate} disabled={readOnly}
                onChange={(e) => setHeader({ developmentDate: e.target.value })} />
            </KypField>
            <KypField label="SR.No" htmlFor="kyp-sr-no" className="col-span-2 sm:col-span-1 lg:col-span-5">
              <Input id="kyp-sr-no" value={h.srNo} maxLength={100} disabled={readOnly} onChange={(e) => setHeader({ srNo: e.target.value })} />
            </KypField>
            <KypField label="Product description" htmlFor="kyp-prod-desc" className="col-span-2 lg:col-span-6">
              <Input id="kyp-prod-desc" value={h.productDescription} maxLength={200} disabled={readOnly}
                onChange={(e) => setHeader({ productDescription: e.target.value })} />
            </KypField>
            <KypField label="Product description display" htmlFor="kyp-prod-desc-display" className="col-span-2 lg:col-span-6">
              <Input id="kyp-prod-desc-display" value={h.productDescDisplay} maxLength={200} disabled={readOnly}
                onChange={(e) => setHeader({ productDescDisplay: e.target.value })} />
            </KypField>
            <KypField label="Customer (master or free text, optional)" className="col-span-2 lg:col-span-6">
              {readOnly ? (
                <p className="pt-2 text-sm">
                  {h.customerCode && <span className="mr-1 font-mono text-xs text-muted-foreground">{h.customerCode}</span>}
                  {h.customerName || "-"}
                </p>
              ) : (
                <div className="flex min-w-0 items-center gap-2">
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <CustomerCombobox placeholder="No customer"
                      value={{ customerCode: h.customerCode || null, customerName: h.customerName }}
                      onChange={(v) => setHeader({ customerCode: v.customerCode ?? "", customerName: [...v.customerName].slice(0, KYP_MAX_CUSTOMER_NAME_LEN).join("") })} />
                  </div>
                  {(h.customerCode || h.customerName) && (
                    <Button type="button" variant="ghost" size="icon" aria-label="Clear customer"
                      onClick={() => setHeader({ customerCode: "", customerName: "" })}><X className="h-4 w-4" /></Button>
                  )}
                </div>
              )}
            </KypField>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Raw material</CardTitle>
          <CardDescription>The material name is generated from type, denier/filament, luster and shade.</CardDescription>
        </CardHeader>
        <CardContent>
          <KypMaterialsEditor materials={state.materials} materialTypes={materialTypes} readOnly={readOnly} serverNames={serverNames}
            onChange={(materials) => setState((s) => ({ ...s, materials }))}
            onRemove={(i) => setState((s) => removeMaterial(s, i))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Processes</CardTitle>
          <CardDescription>Inputs come from raw materials or other processes. Exactly one last process feeds the packing.</CardDescription>
        </CardHeader>
        <CardContent>
          <KypStepsEditor steps={state.steps} materials={state.materials} materialTypes={materialTypes} processTypes={processTypes} serverNames={serverNames}
            readOnly={readOnly} onChange={(steps) => setState((s) => ({ ...s, steps }))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Flow chart</CardTitle>
          <CardDescription>
            Built from the materials and processes above. {readOnly ? "Read-only." : "Drag a node to move it; positions are saved with the draft."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <KypFlowChart state={state} materialTypes={materialTypes} processTypes={processTypes} readOnly={readOnly} serverNames={serverNames}
            onPositionsChange={(moved) => setState((s) => applyFlowMove(s, moved))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Final, packing and notes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-12">
            <KypField label="Final description" htmlFor="kyp-final" className="col-span-2 lg:col-span-8">
              <Input id="kyp-final" value={state.packing.finalDescription} maxLength={200} disabled={readOnly}
                onChange={(e) => setState((s) => ({ ...s, packing: { ...s.packing, finalDescription: e.target.value } }))} />
            </KypField>
            <KypField label="Packing weight (kg)" htmlFor="kyp-packing-kg" className="col-span-2 lg:col-span-4">
              <Input id="kyp-packing-kg" inputMode="decimal" value={state.packing.packingWeightKg} disabled={readOnly}
                onChange={(e) => setState((s) => ({ ...s, packing: { ...s.packing, packingWeightKg: e.target.value } }))} />
            </KypField>
            <KypField label="Notes" htmlFor="kyp-notes" className="col-span-2 lg:col-span-12">
              <Textarea id="kyp-notes" rows={3} maxLength={2000} value={state.notes} disabled={readOnly}
                onChange={(e) => setState((s) => ({ ...s, notes: e.target.value }))} />
            </KypField>
          </div>
        </CardContent>
      </Card>

      {!readOnly && (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t bg-background py-3">
          {error && <p role="alert" className="mr-auto text-sm text-destructive">{error}</p>}
          {!error && dirty && <p className="mr-auto text-sm text-muted-foreground">Unsaved changes</p>}
          <Button type="button" variant="outline" disabled={!dirty || saving} onClick={() => { setState(initial); setError(null) }}>
            Discard changes
          </Button>
          <Button type="button" disabled={saving || !onSave} onClick={() => void save()}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save draft
          </Button>
        </div>
      )}
    </div>
  )
}
