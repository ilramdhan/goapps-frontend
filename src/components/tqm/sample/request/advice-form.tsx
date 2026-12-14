"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { isDecimalString, isDecimalTyping, type TqmSampleAdviceDetail } from "@/types/finance/tqm-sample-request"
import { AdviceItemsEditor } from "./advice-items-editor"
import { LookupSelect } from "./lookup-select"

type K = keyof TqmSampleAdviceDetail & string

export function AdviceForm({ value, onChange, disabled }: { value: TqmSampleAdviceDetail; onChange: (v: TqmSampleAdviceDetail) => void; disabled?: boolean }) {
  const set = (p: Partial<TqmSampleAdviceDetail>) => onChange({ ...value, ...p })
  const text = (k: K, label: string, max: number) => (
    <div className="space-y-1">
      <Label htmlFor={`af-${k}`}>{label}</Label>
      <Input id={`af-${k}`} value={String(value[k] ?? "")} maxLength={max} disabled={disabled} onChange={(e) => set({ [k]: e.target.value })} />
    </div>
  )
  const money = (k: K, label: string) => (
    <div className="space-y-1">
      <Label htmlFor={`af-${k}`}>{`${label} (${value.currencyCode})`}</Label>
      <Input id={`af-${k}`} inputMode="decimal" value={String(value[k] ?? "")} disabled={disabled}
        aria-invalid={!isDecimalString(String(value[k] ?? ""))}
        onChange={(e) => isDecimalTyping(e.target.value) && set({ [k]: e.target.value })} />
    </div>
  )
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        {text("dept", "Department", 30)}
        {text("agent", "Agent", 200)}
        {text("contactPerson", "Contact person", 200)}
        {text("country", "Country", 100)}
        <LookupSelect id="af-send-reason" label="Send reason" category="SEND_REASON" value={value.sendReason} disabled={disabled} onChange={(v) => set({ sendReason: v })} />
        <LookupSelect id="af-currency" label="Currency" category="CURRENCY" value={value.currencyCode} disabled={disabled} onChange={(v) => set({ currencyCode: v || "USD" })} />
        <div className="space-y-1 md:col-span-3">
          <Label htmlFor="af-shipAddress">Ship address</Label>
          <Textarea id="af-shipAddress" value={value.shipAddress} maxLength={1000} disabled={disabled} onChange={(e) => set({ shipAddress: e.target.value })} />
        </div>
        {money("insuranceCost", "Insurance cost")}
        {money("domesticCost", "Domestic cost")}
        {money("estimatedSellingPrice", "Estimated selling price")}
        <div className="space-y-1">
          <Label htmlFor="af-total">{`Total invoice (${value.currencyCode})`}</Label>
          <Input id="af-total" readOnly value={value.totalInvoice || "-"} aria-describedby="af-total-help" />
          <p id="af-total-help" className="text-xs text-muted-foreground">Calculated by the system on save.</p>
        </div>
        <div className="space-y-1 md:col-span-3">
          <Label htmlFor="af-remarks">Remarks</Label>
          <Textarea id="af-remarks" value={value.remarks} maxLength={4000} disabled={disabled} onChange={(e) => set({ remarks: e.target.value })} />
        </div>
      </div>
      <section aria-labelledby="af-items-h" className="space-y-3">
        <h3 id="af-items-h" className="text-sm font-semibold">Items</h3>
        <AdviceItemsEditor items={value.items} currency={value.currencyCode} disabled={disabled} onChange={(items) => set({ items })} />
      </section>
    </div>
  )
}
