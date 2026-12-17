"use client"

import { ChevronDown, Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { isDecimalString, isDecimalTyping, MAX_ADVICE_ITEMS, TqmSampleAdviceItem } from "@/types/finance/tqm-sample-request"
import { ShadeField } from "./shade-field"

type K = keyof TqmSampleAdviceItem & string

export const K7: [K, string][] = [
  ["bws", "BWS"], ["contraction", "Contraction"], ["elongation", "Elongation"], ["entanglement", "Entanglement"],
  ["fiberShrinkage", "Fiber shrinkage"], ["knotRetention1st", "Knot retention 1st"], ["knotRetention2nd", "Knot retention 2nd"],
  ["modulus", "Modulus"], ["opu", "OPU"], ["paperTube", "Paper tube"], ["stability", "Stability"], ["tenacity", "Tenacity"],
  ["torque", "Torque"], ["totalRecovery", "Total recovery"], ["twistDirection", "Twist direction"], ["twistPerM", "Twist per m"],
]
// Decimal fields stay strings; invalid input is simply not accepted (no number conversion anywhere).
const DECIMAL: [K, string][] = [["qty", "Qty"], ["price", "Price"], ["netWeightKg", "Net weight (kg)"]]

// Client-only React keys by item identity (never part of the payload). patch() carries the key to the new object.
const itemKeys = new WeakMap<TqmSampleAdviceItem, number>()
let nextItemKey = 0
function keyOf(it: TqmSampleAdviceItem): number {
  let k = itemKeys.get(it)
  if (k === undefined) itemKeys.set(it, (k = ++nextItemKey))
  return k
}

export function AdviceItemsEditor({ items, onChange, currency, disabled }: {
  items: TqmSampleAdviceItem[]; onChange: (items: TqmSampleAdviceItem[]) => void; currency: string; disabled?: boolean
}) {
  const patch = (i: number, p: Partial<TqmSampleAdviceItem>) => onChange(items.map((it, j) => {
    if (j !== i) return it
    const n = { ...it, ...p }
    itemKeys.set(n, keyOf(it))
    return n
  }))
  const str = (it: TqmSampleAdviceItem, k: K) => String(it[k] ?? "")
  const field = (i: number, k: K, label: string, max: number) => (
    <div className="space-y-1">
      <Label htmlFor={`it-${i}-${k}`}>{label}</Label>
      <Input id={`it-${i}-${k}`} value={str(items[i], k)} maxLength={max} disabled={disabled} onChange={(e) => patch(i, { [k]: e.target.value })} />
    </div>
  )
  return (
    <div className="space-y-4">
      {items.map((it, i) => (
        <fieldset key={keyOf(it)}className="space-y-3 rounded-lg border p-4" disabled={disabled}>
          <legend className="px-1 text-sm font-semibold">Item {i + 1}</legend>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="md:col-span-3">{field(i, "productName", "Product name", 200)}</div>
            {field(i, "denier", "Denier", 50)}
            {field(i, "filament", "Filament", 50)}
            {field(i, "hsCode", "HS code", 30)}
            {DECIMAL.map(([k, label]) => (
              <div className="space-y-1" key={k}>
                <Label htmlFor={`it-${i}-${k}`}>{k === "price" ? `${label} (${currency})` : label}</Label>
                <Input id={`it-${i}-${k}`} inputMode="decimal" value={str(it, k)} disabled={disabled}
                  aria-invalid={!isDecimalString(str(it, k))}
                  onChange={(e) => isDecimalTyping(e.target.value) && patch(i, { [k]: e.target.value })} />
              </div>
            ))}
            {field(i, "qtyUom", "Qty UoM", 20)}
          </div>
          <ShadeField id={`it-${i}-shade`} disabled={disabled}
            value={{ shadeId: it.shadeId, shadeCode: it.shadeCode, shadeName: it.shadeName }} onChange={(s) => patch(i, s)} />
          <div className="space-y-1">
            <Label htmlFor={`it-${i}-notes`}>Item notes</Label>
            <Textarea id={`it-${i}-notes`} value={it.notes} maxLength={2000} disabled={disabled} onChange={(e) => patch(i, { notes: e.target.value })} />
          </div>
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button type="button" variant="ghost" size="sm" className="group"><ChevronDown className="mr-1 h-4 w-4 group-data-[state=open]:rotate-180" />Technical properties</Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="grid gap-3 pt-2 md:grid-cols-4">
              {K7.map(([k, label]) => <div key={k}>{field(i, k, label, k === "twistDirection" ? 20 : 50)}</div>)}
            </CollapsibleContent>
          </Collapsible>
          {!disabled && (
            <Button type="button" variant="outline" size="sm" onClick={() => onChange(items.filter((_, j) => j !== i))}>
              <Trash2 className="mr-1 h-4 w-4" />Remove item {i + 1}
            </Button>
          )}
        </fieldset>
      ))}
      {!disabled && (
        <Button type="button" variant="outline" disabled={items.length >= MAX_ADVICE_ITEMS}
          onClick={() => onChange([...items, TqmSampleAdviceItem.fromPartial({ lineNo: items.length + 1 })])}>
          <Plus className="mr-1 h-4 w-4" />Add item ({items.length}/{MAX_ADVICE_ITEMS})
        </Button>
      )}
    </div>
  )
}
