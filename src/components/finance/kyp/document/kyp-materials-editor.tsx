"use client"

// Raw material tables, one per group (RAW MATERIAL-1, -2, ...). The name column is generated from the
// attributes with the KD-04 formula as the user types; nobody types a product name (PRD F3.2).

import { Fragment } from "react"
import { Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { KypField, KypSelect, toInt } from "./kyp-fields"
import {
  addMaterialToGroup,
  kypMaterialName,
  newMaterial,
  newMaterialSource,
  KYP_MAX_GROUP_NO,
  KYP_MAX_MATERIAL_SOURCES,
  KYP_MAX_MATERIALS,
  KYP_TEXT_LIMITS,
  type KypMaterialData,
} from "@/types/finance/kyp"
import type { KypMaterialType } from "@/types/generated/finance/v1/kyp_master"

type TextField = "suitableLine" | "luster" | "shadeName" | "crossSection" | "trialCode" | "itemCode"
type NumField = "denier" | "filament"

const T = KYP_TEXT_LIMITS.materialText
const C = KYP_TEXT_LIMITS.materialCode
const COLUMNS: { key: TextField | NumField; field: string; label: string; width: string; num?: boolean; max?: number }[] = [
  { key: "suitableLine", field: "SUITABLE_LINE", label: "Suitable line", width: "w-28", max: T },
  { key: "denier", field: "DENIER", label: "Denier", width: "w-20", num: true },
  { key: "filament", field: "FILAMENT", label: "Filament", width: "w-20", num: true },
  { key: "luster", field: "LUSTER", label: "Luster / type of tex", width: "w-40", max: T },
  { key: "shadeName", field: "SHADE_NAME", label: "Shade name", width: "w-44", max: T },
  { key: "crossSection", field: "CROSS_SECTION", label: "Cross sec.", width: "w-20", max: T },
  { key: "trialCode", field: "TRIAL_CODE", label: "Trial code", width: "w-24", max: C },
  { key: "itemCode", field: "ITEM_CODE", label: "Item code", width: "w-28", max: C },
]

interface KypMaterialsEditorProps {
  materials: KypMaterialData[]
  onChange: (materials: KypMaterialData[]) => void
  /** Removing a material also drops the step inputs that used it, so the parent handles it. */
  onRemove: (index: number) => void
  materialTypes: KypMaterialType[]
  readOnly?: boolean
  /** Server-generated names by ref_key (KypMaterial.material_display_name), shown in read-only mode. */
  serverNames?: Map<string, string>
}

export function KypMaterialsEditor({ materials, onChange, onRemove, materialTypes, readOnly, serverNames }: KypMaterialsEditorProps) {
  const nameOf = (m: KypMaterialData) => (readOnly && serverNames?.get(m.refKey)) || kypMaterialName(m, materialTypes)
  const groups = [...new Set(materials.map((m) => m.groupNo))].sort((a, b) => a - b)
  const full = materials.length >= KYP_MAX_MATERIALS
  const nextGroup = (groups.at(-1) ?? 0) + 1

  const typeOptions = (current: string) =>
    materialTypes
      .filter((t) => t.isActive || t.code === current)
      .map((t) => ({ value: t.code, label: t.isActive ? t.name : `${t.name} (inactive)` }))

  const relevant = (code: string) => {
    const t = materialTypes.find((x) => x.code === code)
    return t && t.relevantFields.length > 0 ? new Set(t.relevantFields) : null
  }

  const patch = (i: number, p: Partial<KypMaterialData>) => onChange(materials.map((m, j) => (j === i ? { ...m, ...p } : m)))

  // KD-11: a source is another material of the same revision (never the material itself).
  const sourceOptions = (self: KypMaterialData) =>
    materials
      .filter((o) => o.refKey !== self.refKey)
      .map((o) => ({ value: o.refKey, label: `RM-${o.groupNo}: ${nameOf(o) || o.refKey}` }))

  return (
    <div className="space-y-4">
      {groups.length === 0 && <p className="text-sm text-muted-foreground">No raw material yet.</p>}
      {groups.map((g) => (
        <div key={g} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Raw material-{g}</p>
            {!readOnly && (
              <Button type="button" variant="outline" size="sm" disabled={full} onClick={() => onChange(addMaterialToGroup(materials, g))}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Add material to group {g}
              </Button>
            )}
          </div>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[1100px] text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="w-36 px-2 py-2 text-left font-medium">Type</th>
                  {COLUMNS.map((c) => (
                    <th key={c.key} className={`${c.width} px-2 py-2 text-left font-medium`}>{c.label}</th>
                  ))}
                  <th className="min-w-56 px-2 py-2 text-left font-medium">Name (auto)</th>
                  {!readOnly && <th className="w-10" />}
                </tr>
              </thead>
              <tbody>
                {materials.map((m, i) => {
                  if (m.groupNo !== g) return null
                  const rel = relevant(m.materialTypeCode)
                  const row = i + 1
                  return (
                    <Fragment key={m.refKey}>
                    <tr className="border-t align-top">
                      <td className="px-2 py-1.5">
                        <KypSelect aria-label={`Material ${row} type`} value={m.materialTypeCode} placeholder="Select..."
                          options={typeOptions(m.materialTypeCode)} disabled={readOnly}
                          onValueChange={(v) => patch(i, { materialTypeCode: v })} />
                      </td>
                      {COLUMNS.map((c) => {
                        const v = m[c.key]
                        const off = rel !== null && !rel.has(c.field) && !v
                        return (
                          <td key={c.key} className="px-2 py-1.5">
                            <Input aria-label={`Material ${row} ${c.label}`} className="h-9" disabled={readOnly || off}
                              placeholder={off ? "-" : undefined}
                              inputMode={c.num ? "numeric" : undefined} maxLength={c.max}
                              value={c.num ? (v ? String(v) : "") : String(v)}
                              onChange={(e) => patch(i, c.num ? { [c.key]: toInt(e.target.value) } : { [c.key]: e.target.value })} />
                          </td>
                        )
                      })}
                      <td className="px-2 py-1.5">
                        <span data-testid={`material-name-${m.refKey}`} className="block pt-2 font-medium">
                          {nameOf(m) || <span className="text-muted-foreground">-</span>}
                        </span>
                      </td>
                      {!readOnly && (
                        <td className="px-1 py-1.5">
                          <Button type="button" variant="ghost" size="icon" aria-label={`Remove material ${row}`} onClick={() => onRemove(i)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      )}
                    </tr>
                    {(!readOnly || m.sources.length > 0) && (
                      <tr data-testid={`material-sources-${m.refKey}`} className="bg-muted/20">
                        <td colSpan={COLUMNS.length + (readOnly ? 2 : 3)} className="px-2 py-2">
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Made from (source materials)</p>
                            {m.sources.length === 0 && <p className="text-xs text-muted-foreground">No source.</p>}
                            {m.sources.map((x, j) => (
                              <div key={j} className="grid grid-cols-6 items-end gap-2 md:grid-cols-12">
                                <KypField label="Source material" className="col-span-4 md:col-span-6">
                                  <KypSelect aria-label={`Material ${row} source ${j + 1}`} value={x.sourceRef} placeholder="Select material..."
                                    options={sourceOptions(m)} disabled={readOnly}
                                    onValueChange={(v) => patch(i, { sources: m.sources.map((y, k) => (k === j ? { ...y, sourceRef: v } : y)) })} />
                                </KypField>
                                <KypField label="Ends (X)" className="col-span-2 md:col-span-2">
                                  <Input aria-label={`Material ${row} source ${j + 1} ends`} inputMode="numeric" value={x.ends ? String(x.ends) : ""} disabled={readOnly}
                                    onChange={(e) => patch(i, { sources: m.sources.map((y, k) => (k === j ? { ...y, ends: toInt(e.target.value) } : y)) })} />
                                </KypField>
                                {!readOnly && (
                                  <div className="col-span-1 flex justify-end">
                                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove source ${j + 1} of material ${row}`}
                                      onClick={() => patch(i, { sources: m.sources.filter((_, k) => k !== j) })}><Trash2 className="h-4 w-4" /></Button>
                                  </div>
                                )}
                              </div>
                            ))}
                            {!readOnly && (
                              <Button type="button" variant="outline" size="sm" aria-label={`Add source to material ${row}`}
                                disabled={m.sources.length >= KYP_MAX_MATERIAL_SOURCES || materials.length < 2}
                                onClick={() => patch(i, { sources: [...m.sources, newMaterialSource()] })}>
                                <Plus className="mr-1 h-3.5 w-3.5" /> Source
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {!readOnly && (
        <Button type="button" variant="outline" size="sm" disabled={full || nextGroup > KYP_MAX_GROUP_NO}
          onClick={() => onChange([...materials, newMaterial(materials, nextGroup)])}>
          <Plus className="mr-1 h-3.5 w-3.5" /> Add raw material group
        </Button>
      )}
    </div>
  )
}
