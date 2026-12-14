"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { TqmSampleColorDetail } from "@/types/finance/tqm-sample-request"
import { LookupSelect } from "./lookup-select"
import { ShadeField } from "./shade-field"

type K = keyof TqmSampleColorDetail & string

// [label, customer key, MGT key, lookup category | null = free text] (legacy TQMCDM04, customer vs MGT side by side)
const PAIRS: [string, K, K, string | null][] = [
  ["Polymer", "customerPolymer", "mgtPolymer", "POLYMER"],
  ["Luster", "customerLuster", "mgtLuster", "LUSTER"],
  ["Cross section", "customerCrossSection", "mgtCrossSection", "CROSS_SECTION"],
  ["Denier / filament", "customerDenier", "mgtDenier", null],
  ["Fastness", "customerFastness", "mgtFastness", "FASTNESS"],
  ["End use", "customerEndUse", "mgtEndUse", "END_USE"],
  ["Matching", "customerMatching", "mgtMatching", "MATCHING"],
  ["Light source", "customerLightSource", "mgtLightSource", "LIGHT_SOURCE"],
  ["Dosing", "customerDosing", "mgtDosing", null],
]

export function ColorForm({ value, onChange, disabled }: { value: TqmSampleColorDetail; onChange: (v: TqmSampleColorDetail) => void; disabled?: boolean }) {
  const set = (k: K, v: string) => onChange({ ...value, [k]: v })
  const text = (k: K, label: string, id: string, max: number) => (
    <div className="space-y-1">
      <Label htmlFor={id} className="sr-only">{label}</Label>
      <Input id={id} aria-label={label} value={String(value[k] ?? "")} maxLength={max} disabled={disabled} onChange={(e) => set(k, e.target.value)} />
    </div>
  )
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cf-product">Product</Label>
          <Input id="cf-product" value={value.product} maxLength={200} disabled={disabled} onChange={(e) => set("product", e.target.value)} />
        </div>
        <LookupSelect id="cf-sample-form" label="Sample form" category="SAMPLE_FORM" value={value.sampleForm} disabled={disabled} onChange={(v) => set("sampleForm", v)} />
        <div className="space-y-1">
          <Label htmlFor="cf-priority">Priority</Label>
          <Input id="cf-priority" value={value.priority} maxLength={30} disabled={disabled} onChange={(e) => set("priority", e.target.value)} />
        </div>
      </div>

      <ShadeField id="cf-shade" disabled={disabled}
        value={{ shadeId: value.shadeId, shadeCode: value.shadeCode, shadeName: value.shadeName }}
        onChange={(s) => onChange({ ...value, ...s })} />

      <fieldset className="space-y-3" disabled={disabled}>
        <legend className="text-sm font-semibold">Specification</legend>
        <div className="grid grid-cols-[8rem_1fr_1fr] items-end gap-3 text-sm font-medium" aria-hidden="true">
          <span />
          <span>Customer</span>
          <span>MGT</span>
        </div>
        {PAIRS.map(([label, ck, mk, cat], i) => (
          <div key={ck} className="grid grid-cols-[8rem_1fr_1fr] items-center gap-3">
            <span className="text-sm">{label}</span>
            {cat ? (
              <>
                <LookupSelect id={`cf-c-${i}`} label={`Customer ${label}`} hideLabel category={cat} value={String(value[ck] ?? "")} disabled={disabled} onChange={(v) => set(ck, v)} />
                <LookupSelect id={`cf-m-${i}`} label={`MGT ${label}`} hideLabel category={cat} value={String(value[mk] ?? "")} disabled={disabled} onChange={(v) => set(mk, v)} />
              </>
            ) : (
              <>
                {text(ck, `Customer ${label}`, `cf-c-${i}`, 50)}
                {text(mk, `MGT ${label}`, `cf-m-${i}`, 50)}
              </>
            )}
          </div>
        ))}
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cf-reference">Customer reference</Label>
          <Textarea id="cf-reference" value={value.reference} maxLength={500} disabled={disabled} onChange={(e) => set("reference", e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cf-potential">Potential</Label>
          <Textarea id="cf-potential" value={value.potential} maxLength={500} disabled={disabled} onChange={(e) => set("potential", e.target.value)} />
        </div>
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="cf-notes">Notes</Label>
          <Textarea id="cf-notes" value={value.notes} maxLength={4000} disabled={disabled} onChange={(e) => set("notes", e.target.value)} />
        </div>
      </div>
    </div>
  )
}
