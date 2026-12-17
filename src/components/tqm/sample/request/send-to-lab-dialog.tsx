"use client"

import { useState } from "react"

import { FormDialog } from "@/components/shared"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useSendToLab } from "@/hooks/finance/use-tqm-sample-lab"
import { useTqmSampleSuppliersList } from "@/hooks/finance/use-tqm-sample-master"
import { ActiveFilter } from "@/types/generated/finance/v1/uom"
import { isDecimalTyping, isDecimalString, type TqmSampleRequest } from "@/types/finance/tqm-sample-request"

const EMPTY = { supplierId: "", refName: "", refCode: "", matchingProduct: "", poyKg: "", qtyBobbin: "" }

/** Officer sends the request to a lab supplier (internal supplier -> LAB works it; external -> officer). */
export function SendToLabDialog(props: { request: TqmSampleRequest; open: boolean; onOpenChange: (o: boolean) => void }) {
  // Mounted only while open, so the form state starts fresh on every open (no reset effect needed).
  return props.open ? <SendToLabBody {...props} /> : null
}

function SendToLabBody({ request, open, onOpenChange }: { request: TqmSampleRequest; open: boolean; onOpenChange: (o: boolean) => void }) {
  const send = useSendToLab()
  const suppliers = useTqmSampleSuppliersList({ page: 1, pageSize: 100, activeFilter: ActiveFilter.ACTIVE_FILTER_ACTIVE, sortBy: "name", sortOrder: "asc" })
  const [f, setF] = useState({ ...EMPTY, matchingProduct: request.color?.product ?? "" })
  const [tried, setTried] = useState(false)

  const set = (k: keyof typeof EMPTY) => (v: string) => setF((s) => ({ ...s, [k]: v }))
  const qtyOk = f.qtyBobbin === "" || /^[0-9]{1,6}$/.test(f.qtyBobbin)
  const valid = !!f.supplierId && isDecimalString(f.poyKg) && qtyOk
  const submit = () => {
    setTried(true)
    if (!valid) return
    send.mutate(
      {
        requestId: request.requestId, supplierId: Number(f.supplierId), refName: f.refName.trim(), refCode: f.refCode.trim(),
        matchingProduct: f.matchingProduct.trim(), poyKg: f.poyKg, qtyBobbin: Number(f.qtyBobbin || 0), expectedStatus: request.status,
      },
      { onSuccess: () => onOpenChange(false), onError: (e) => { if ((e as { statusCode?: number }).statusCode === 412) onOpenChange(false) } }
    )
  }

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title="Kirim ke lab" description="Satu trial terbuka per request." size="lg"
      isLoading={send.isPending} submitText="Kirim" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="lab-supplier">Supplier <span className="text-destructive" aria-hidden="true">*</span></Label>
          <Select value={f.supplierId} onValueChange={set("supplierId")}>
            <SelectTrigger id="lab-supplier" className="w-full" aria-invalid={tried && !f.supplierId}><SelectValue placeholder="Pilih supplier..." /></SelectTrigger>
            <SelectContent>
              {(suppliers.data?.data ?? []).map((s) => (
                <SelectItem key={s.supplierId} value={String(s.supplierId)}>{s.name}{s.isInternal ? " (internal)" : ""}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {tried && !f.supplierId && <p role="alert" className="text-sm text-destructive">Supplier wajib dipilih.</p>}
        </div>
        <Field id="lab-ref-name" label="Ref name" value={f.refName} onChange={set("refName")} />
        <Field id="lab-ref-code" label="Ref code" value={f.refCode} onChange={set("refCode")} max={60} />
        <div className="sm:col-span-2"><Field id="lab-matching" label="Matching product" value={f.matchingProduct} onChange={set("matchingProduct")} /></div>
        <div className="space-y-1">
          <Label htmlFor="lab-poy">POY (kg)</Label>
          <Input id="lab-poy" inputMode="decimal" value={f.poyKg} aria-invalid={tried && !isDecimalString(f.poyKg)}
            onChange={(e) => isDecimalTyping(e.target.value) && set("poyKg")(e.target.value)} />
          {tried && !isDecimalString(f.poyKg) && <p role="alert" className="text-sm text-destructive">Angka desimal tidak valid.</p>}
        </div>
        <div className="space-y-1">
          <Label htmlFor="lab-bobbin">Qty bobbin</Label>
          <Input id="lab-bobbin" inputMode="numeric" value={f.qtyBobbin} aria-invalid={tried && !qtyOk}
            onChange={(e) => /^[0-9]{0,6}$/.test(e.target.value) && set("qtyBobbin")(e.target.value)} />
        </div>
      </div>
    </FormDialog>
  )
}

function Field({ id, label, value, onChange, max = 200 }: { id: string; label: string; value: string; onChange: (v: string) => void; max?: number }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
