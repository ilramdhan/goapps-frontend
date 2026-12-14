"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { CustomerCombobox, type CustomerComboboxValue } from "@/components/finance/customer/customer-combobox"
import { useCreateTqmSampleRequest, useUpdateTqmSampleRequest } from "@/hooks/finance/use-tqm-sample-request"
import { adviceDecimalsValid, TqmSampleAdviceDetail, TqmSampleColorDetail, type TqmSampleRequest } from "@/types/finance/tqm-sample-request"
import { AdviceForm } from "./advice-form"
import { ColorForm } from "./color-form"

/** Create (no `existing`) or edit a DRAFT. Type is fixed by `type` / the existing request. */
export function RequestEditor({ type, existing, initial, sourceRequestId, onSaved, onCancel }: {
  type: "COLOR" | "SAMPLE"
  existing?: TqmSampleRequest
  /** Prefill for a new request (e.g. SAMPLE from a COLOR). */
  initial?: { customer?: CustomerComboboxValue; color?: Partial<TqmSampleColorDetail>; advice?: Partial<TqmSampleAdviceDetail> }
  sourceRequestId?: number
  onSaved: (id: number) => void
  onCancel: () => void
}) {
  const [customer, setCustomer] = useState<CustomerComboboxValue>(
    existing ? { customerCode: existing.customerCode || null, customerName: existing.customerName } : initial?.customer ?? { customerCode: null, customerName: "" }
  )
  const [color, setColor] = useState(() => TqmSampleColorDetail.fromPartial(existing?.color ?? initial?.color ?? {}))
  const [advice, setAdvice] = useState(() =>
    TqmSampleAdviceDetail.fromPartial({ currencyCode: "USD", ...(existing?.advice ?? initial?.advice ?? {}) })
  )
  const create = useCreateTqmSampleRequest()
  const update = useUpdateTqmSampleRequest()
  const pending = create.isPending || update.isPending
  const [touched, setTouched] = useState(false)
  const missingCustomer = !customer.customerName.trim()
  const badDecimals = type === "SAMPLE" && !adviceDecimalsValid(advice)

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (missingCustomer || badDecimals) return
    const detail = type === "COLOR" ? { color } : { advice }
    const base = { customerCode: customer.customerCode ?? "", customerName: customer.customerName.trim(), ...detail }
    if (existing) update.mutate({ requestId: existing.requestId, ...base }, { onSuccess: (r) => onSaved(r.requestId) })
    else create.mutate({ ...base, sourceRequestId }, { onSuccess: (r) => onSaved(r.requestId) })
  }

  return (
    <form onSubmit={save} className="space-y-6" noValidate>
      <div className="space-y-1">
        <Label id="re-customer-label">Customer <span className="text-destructive" aria-hidden="true">*</span><span className="sr-only">(required)</span></Label>
        <div role="group" aria-labelledby="re-customer-label">
          <CustomerCombobox value={customer} onChange={setCustomer} disabled={pending} />
        </div>
        {touched && missingCustomer && <p role="alert" className="text-xs text-destructive">Select a customer or type a prospect name.</p>}
      </div>
      {touched && badDecimals && <p role="alert" className="text-xs text-destructive">Fix the highlighted numbers (up to 12 digits, optional . and up to 6 decimals, e.g. 1.5, not 1.).</p>}
      {type === "COLOR" ? <ColorForm value={color} onChange={setColor} disabled={pending} /> : <AdviceForm value={advice} onChange={setAdvice} disabled={pending} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save draft</Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>Cancel</Button>
      </div>
    </form>
  )
}
