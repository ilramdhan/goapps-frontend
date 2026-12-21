"use client"

// Process list of a KYP revision (PRD F3.3): label, process type, inputs (material or another process,
// TOP/BOTTOM, ends per creel), output, TPM + twist, machines, parameters (template + extra rows), notes.
// Array order is the display order (sort_order is numbered on save).

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { KypField, KypSelect, toInt, type KypOption } from "./kyp-fields"
import { KypMachinePicker } from "./kyp-machine-picker"
import {
  KYP_MAX_STEP_INPUTS,
  KYP_MAX_STEP_PARAMS,
  KYP_MAX_STEPS,
  KYP_POSITION_OPTIONS,
  KYP_TEXT_LIMITS,
  KYP_TWIST_OPTIONS,
  applyParamTemplate,
  changeProcessType,
  kypMaterialName,
  moveItem,
  newInput,
  newStep,
  parseSourceValue,
  removeStep,
  renameStep,
  sourceValue,
  type KypEditorStep,
  type KypMaterialData,
} from "@/types/finance/kyp"
import type { KypMaterialType, KypProcessType } from "@/types/generated/finance/v1/kyp_master"

interface KypStepsEditorProps {
  steps: KypEditorStep[]
  onChange: (steps: KypEditorStep[]) => void
  materials: KypMaterialData[]
  materialTypes: KypMaterialType[]
  processTypes: KypProcessType[]
  readOnly?: boolean
  /** Server-generated material names by ref_key, used in read-only mode. */
  serverNames?: Map<string, string>
}

export function KypStepsEditor({ steps, onChange, materials, materialTypes, processTypes, readOnly, serverNames }: KypStepsEditorProps) {
  const patch = (i: number, p: Partial<KypEditorStep>) => onChange(steps.map((s, j) => (j === i ? { ...s, ...p } : s)))
  const templateOf = (code: string) => processTypes.find((p) => p.code === code)?.params ?? []

  const processOptions = (current: string): KypOption[] =>
    processTypes
      .filter((p) => p.isActive || p.code === current)
      .map((p) => ({ value: p.code, label: p.isActive ? p.name : `${p.name} (inactive)` }))

  const sourceOptions = (selfUid: string): KypOption[] => [
    ...materials.map((m) => ({
      value: `M:${m.refKey}`,
      label: `RM-${m.groupNo}: ${(readOnly && serverNames?.get(m.refKey)) || kypMaterialName(m, materialTypes) || m.refKey}`,
      group: "Material",
    })),
    ...steps
      .filter((s) => s.uid !== selfUid)
      .map((s) => ({ value: `S:${s.uid}`, label: `Process ${s.label.trim().toUpperCase() || "(no label)"}${s.outputText ? `: ${s.outputText}` : ""}`, group: "Process" })),
  ]

  return (
    <div className="space-y-4">
      {steps.length === 0 && <p className="text-sm text-muted-foreground">No process yet.</p>}
      {steps.map((s, i) => {
        const L = s.label || `#${i + 1}`
        const setInputs = (inputs: KypEditorStep["inputs"]) => patch(i, { inputs })
        return (
          <section key={s.uid} aria-label={`Process ${L}`} className="space-y-3 rounded-md border p-3">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-12">
              <KypField label="Label" htmlFor={`step-${i}-label`} className="col-span-1 md:col-span-2">
                <Input id={`step-${i}-label`} aria-label={`Process ${i + 1} label`} value={s.label} disabled={readOnly} maxLength={10}
                  onChange={(e) => onChange(renameStep(steps, i, e.target.value))} />
              </KypField>
              <KypField label="Process type" className="col-span-1 md:col-span-4">
                <KypSelect aria-label={`Process ${i + 1} type`} value={s.processTypeCode} placeholder="Select..." disabled={readOnly}
                  options={processOptions(s.processTypeCode)}
                  onValueChange={(v) => onChange(steps.map((x, j) => (j === i ? changeProcessType(x, v, templateOf(v)) : x)))} />
              </KypField>
              <KypField label="TPM" className="col-span-1 md:col-span-2">
                <Input aria-label={`Process ${i + 1} TPM`} inputMode="decimal" value={s.tpm} disabled={readOnly}
                  onChange={(e) => patch(i, { tpm: e.target.value })} />
              </KypField>
              <KypField label="Twist" className="col-span-1 md:col-span-2">
                <KypSelect aria-label={`Process ${i + 1} twist`} value={String(s.twistDirection)} disabled={readOnly}
                  options={KYP_TWIST_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))}
                  onValueChange={(v) => patch(i, { twistDirection: Number(v) })} />
              </KypField>
              {!readOnly && (
                <div className="col-span-2 flex items-end justify-end gap-1 md:col-span-2">
                  <Button type="button" variant="ghost" size="icon" aria-label={`Move process ${L} up`} disabled={i === 0}
                    onClick={() => onChange(moveItem(steps, i, i - 1))}><ArrowUp className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Move process ${L} down`} disabled={i === steps.length - 1}
                    onClick={() => onChange(moveItem(steps, i, i + 1))}><ArrowDown className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove process ${L}`}
                    onClick={() => onChange(removeStep(steps, i))}><Trash2 className="h-4 w-4" /></Button>
                </div>
              )}
              <KypField label="Output" className="col-span-2 md:col-span-12">
                <Input aria-label={`Process ${i + 1} output`} value={s.outputText} maxLength={KYP_TEXT_LIMITS.outputText} disabled={readOnly} placeholder='e.g. TCY 3600/864-210 TPM "S"'
                  onChange={(e) => patch(i, { outputText: e.target.value })} />
              </KypField>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Inputs</p>
              {s.inputs.length === 0 && <p className="text-xs text-muted-foreground">No input.</p>}
              {s.inputs.map((x, j) => (
                <div key={j} className="grid grid-cols-6 items-end gap-2 md:grid-cols-12">
                  <KypField label="Source" className="col-span-6 md:col-span-7">
                    <KypSelect aria-label={`Process ${i + 1} input ${j + 1} source`} value={sourceValue(x)} placeholder="Select material or process..."
                      options={sourceOptions(s.uid)} disabled={readOnly}
                      onValueChange={(v) => setInputs(s.inputs.map((y, k) => (k === j ? { ...y, ...parseSourceValue(v) } : y)))} />
                  </KypField>
                  <KypField label="Position" className="col-span-3 md:col-span-2">
                    <KypSelect aria-label={`Process ${i + 1} input ${j + 1} position`} value={String(x.position)} disabled={readOnly}
                      options={KYP_POSITION_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))}
                      onValueChange={(v) => setInputs(s.inputs.map((y, k) => (k === j ? { ...y, position: Number(v) } : y)))} />
                  </KypField>
                  <KypField label="Ends (X)" className="col-span-2 md:col-span-2">
                    <Input aria-label={`Process ${i + 1} input ${j + 1} ends`} inputMode="numeric" value={x.ends ? String(x.ends) : ""} disabled={readOnly}
                      onChange={(e) => setInputs(s.inputs.map((y, k) => (k === j ? { ...y, ends: toInt(e.target.value) } : y)))} />
                  </KypField>
                  {!readOnly && (
                    <div className="col-span-1 flex justify-end">
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remove input ${j + 1} of process ${L}`}
                        onClick={() => setInputs(s.inputs.filter((_, k) => k !== j))}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  )}
                </div>
              ))}
              {!readOnly && (
                <Button type="button" variant="outline" size="sm" disabled={s.inputs.length >= KYP_MAX_STEP_INPUTS}
                  aria-label={`Add input to process ${i + 1}`} onClick={() => setInputs([...s.inputs, newInput()])}>
                  <Plus className="mr-1 h-3.5 w-3.5" /> Input
                </Button>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Machines</p>
              <KypMachinePicker label={`Add machine to process ${i + 1}`} value={s.machines} disabled={readOnly}
                onChange={(machines) => patch(i, { machines })} />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Parameters</p>
                {!readOnly && templateOf(s.processTypeCode).length > 0 && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => patch(i, { params: applyParamTemplate(s.params, templateOf(s.processTypeCode)) })}>
                    Fill from template
                  </Button>
                )}
              </div>
              {s.params.length === 0 && <p className="text-xs text-muted-foreground">No parameter.</p>}
              {s.params.map((p, j) => {
                const set = (q: Partial<typeof p>) => patch(i, { params: s.params.map((y, k) => (k === j ? { ...y, ...q } : y)) })
                return (
                  <div key={j} className="grid grid-cols-6 items-center gap-2 md:grid-cols-12">
                    <Input aria-label={`Process ${i + 1} parameter ${j + 1} label`} className="col-span-6 md:col-span-6" value={p.label} maxLength={KYP_TEXT_LIMITS.paramLabel} disabled={readOnly}
                      onChange={(e) => set({ label: e.target.value })} />
                    <Input aria-label={`Process ${i + 1} parameter ${j + 1} value`} className="col-span-3 md:col-span-3" value={p.value} maxLength={KYP_TEXT_LIMITS.paramValue} disabled={readOnly}
                      placeholder="Value" onChange={(e) => set({ value: e.target.value })} />
                    <Input aria-label={`Process ${i + 1} parameter ${j + 1} unit`} className="col-span-2 md:col-span-2" value={p.unit} maxLength={KYP_TEXT_LIMITS.paramUnit} disabled={readOnly}
                      placeholder="Unit" onChange={(e) => set({ unit: e.target.value })} />
                    {!readOnly && (
                      <div className="col-span-1 flex justify-end">
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove parameter ${j + 1} of process ${L}`}
                          onClick={() => patch(i, { params: s.params.filter((_, k) => k !== j) })}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    )}
                  </div>
                )
              })}
              {!readOnly && (
                <Button type="button" variant="outline" size="sm" disabled={s.params.length >= KYP_MAX_STEP_PARAMS}
                  aria-label={`Add parameter to process ${i + 1}`}
                  onClick={() => patch(i, { params: [...s.params, { label: "", value: "", unit: "", sortOrder: 0 }] })}>
                  <Plus className="mr-1 h-3.5 w-3.5" /> Parameter
                </Button>
              )}
            </div>

            <KypField label="Notes">
              <Textarea aria-label={`Process ${i + 1} notes`} rows={2} value={s.notes} maxLength={KYP_TEXT_LIMITS.stepNotes} disabled={readOnly}
                onChange={(e) => patch(i, { notes: e.target.value })} />
            </KypField>
          </section>
        )
      })}
      {!readOnly && (
        <Button type="button" variant="outline" size="sm" disabled={steps.length >= KYP_MAX_STEPS} onClick={() => onChange([...steps, newStep(steps)])}>
          <Plus className="mr-1 h-3.5 w-3.5" /> Add process
        </Button>
      )}
    </div>
  )
}
