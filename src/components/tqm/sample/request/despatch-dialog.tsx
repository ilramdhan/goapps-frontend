"use client"

import { useState } from "react"

import { FormDialog } from "@/components/shared"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useDespatchShipment } from "@/hooks/finance/use-tqm-sample-shipment"
import { ApiError } from "@/lib/api"
import { isDecimalTyping } from "@/types/finance/tqm-sample-request"
import { DEFAULT_CURRENCY, validateDespatch, type DespatchForm, type TqmSampleShipment } from "@/types/finance/tqm-sample-shipment"
import { LookupSelect } from "./lookup-select"

const today = () => new Date().toLocaleDateString("sv-SE") // yyyy-mm-dd in local time

const initial = (s: TqmSampleShipment, defaultAddress: string): DespatchForm => ({
  courier: s.courier, currencyCode: s.currencyCode || DEFAULT_CURRENCY, grossWeightKg: "", ratePerKg: "",
  packageCount: s.packageCount > 0 ? String(s.packageCount) : "", despatchDate: today(),
  shipAddress: s.shipAddress || defaultAddress, dimensions: s.dimensions,
})

/** DESPATCH/OFFICER records the courier details and moves READY_TO_SEND -> DESPATCHED. Weight and rate stay strings. */
export function DespatchDialog(props: { shipment: TqmSampleShipment; defaultAddress?: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  // Mounted only while open, so the form state starts fresh on every open (no reset effect needed).
  return props.open ? <DespatchDialogBody {...props} /> : null
}

function DespatchDialogBody({ shipment, defaultAddress = "", open, onOpenChange }: {
  shipment: TqmSampleShipment; defaultAddress?: string; open: boolean; onOpenChange: (o: boolean) => void
}) {
  const m = useDespatchShipment()
  const [f, setF] = useState<DespatchForm>(() => initial(shipment, defaultAddress))
  const [tried, setTried] = useState(false)

  const isColor = !!shipment.shipmentNo // SAMPLE shipments have no number
  const errors = validateDespatch(f, isColor)
  const set = (k: keyof DespatchForm) => (v: string) => setF((s) => ({ ...s, [k]: v }))
  const err = (k: keyof DespatchForm) => tried && errors[k] ? <p role="alert" className="text-sm text-destructive">{errors[k]}</p> : null
  const submit = () => {
    setTried(true)
    if (Object.keys(errors).length > 0) return
    m.mutate(
      { shipmentId: shipment.shipmentId, form: { ...f, shipAddress: f.shipAddress.trim() } },
      // 412 = already despatched / request no longer READY_TO_SEND: the hook reloads, close the dialog.
      { onSuccess: () => onOpenChange(false), onError: (e) => { if (e instanceof ApiError && e.statusCode === 412) onOpenChange(false) } }
    )
  }

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} size="xl" title={`Despatch ${shipment.shipmentNo || shipment.requestNo}`}
      description="Setelah despatch, pengiriman tidak bisa diubah." isLoading={m.isPending} submitText="Despatch" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <LookupSelect id="dsp-courier" label="Kurir *" category="COURIER" value={f.courier} onChange={set("courier")} />
          {err("courier")}
        </div>
        <div>
          <LookupSelect id="dsp-currency" label="Mata uang *" category="CURRENCY" value={f.currencyCode} onChange={set("currencyCode")} />
          {err("currencyCode")}
        </div>
        <div className="space-y-1">
          <Label htmlFor="dsp-weight">Berat kotor (kg) *</Label>
          <Input id="dsp-weight" inputMode="decimal" value={f.grossWeightKg} aria-invalid={tried && !!errors.grossWeightKg}
            onChange={(e) => isDecimalTyping(e.target.value) && set("grossWeightKg")(e.target.value)} />
          {err("grossWeightKg")}
        </div>
        <div className="space-y-1">
          <Label htmlFor="dsp-rate">Tarif per kg *</Label>
          <Input id="dsp-rate" inputMode="decimal" value={f.ratePerKg} aria-invalid={tried && !!errors.ratePerKg}
            onChange={(e) => isDecimalTyping(e.target.value) && set("ratePerKg")(e.target.value)} />
          {err("ratePerKg")}
        </div>
        <div className="space-y-1">
          <Label htmlFor="dsp-pkg">Jumlah paket *</Label>
          <Input id="dsp-pkg" inputMode="numeric" value={f.packageCount} aria-invalid={tried && !!errors.packageCount}
            onChange={(e) => /^[0-9]{0,9}$/.test(e.target.value) && set("packageCount")(e.target.value)} />
          {err("packageCount")}
        </div>
        <div className="space-y-1">
          <Label htmlFor="dsp-date">Tanggal despatch *</Label>
          <Input id="dsp-date" type="date" value={f.despatchDate} aria-invalid={tried && !!errors.despatchDate} onChange={(e) => set("despatchDate")(e.target.value)} />
          {err("despatchDate")}
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="dsp-dim">Dimensi</Label>
          <Input id="dsp-dim" value={f.dimensions} maxLength={100} onChange={(e) => set("dimensions")(e.target.value)} />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="dsp-address">{isColor ? "Alamat kirim *" : "Alamat kirim"}</Label>
          <Textarea id="dsp-address" value={f.shipAddress} maxLength={1000} aria-describedby="dsp-address-hint" aria-invalid={tried && !!errors.shipAddress} onChange={(e) => set("shipAddress")(e.target.value)} />
          <p id="dsp-address-hint" className="text-xs text-muted-foreground">Wajib untuk COLOR. SAMPLE: kosong = alamat advice.</p>
          {err("shipAddress")}
        </div>
      </div>
    </FormDialog>
  )
}
