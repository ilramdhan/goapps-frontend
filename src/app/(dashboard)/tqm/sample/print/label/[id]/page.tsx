"use client"

import { useParams } from "next/navigation"

import { errMsg, KV, PrintShell } from "@/components/tqm/sample/print/print-shell"
import { useTqmSampleRequest } from "@/hooks/finance/use-tqm-sample-request"
import { useTqmSampleShipmentByRequest } from "@/hooks/finance/use-tqm-sample-shipment"
import { shipmentNoOf } from "@/types/finance/tqm-sample-shipment"

/** [id] = request id. Address = shipment address, else the SAMPLE advice ship address. */
export default function LabelPrintPage() {
  const id = Number(useParams<{ id: string }>().id) || 0
  const rq = useTqmSampleRequest(id)
  const sh = useTqmSampleShipmentByRequest(id)
  const s = sh.data
  const req = rq.data
  const failed = rq.isError || sh.isError || (!rq.isLoading && !sh.isLoading && (!req || !s))
  return (
    <PrintShell title="Label Pengiriman" docName={req ? `Label ${req.requestNo || `#${req.requestId}`}` : undefined} loading={rq.isLoading || sh.isLoading}
      error={failed ? errMsg(rq.error ?? sh.error, "Pengiriman belum dibuat") : undefined}>
      {req && s && (
        <KV rows={[
          ["No request", req.requestNo], ["Customer", req.customerName], ["Penerima", s.recipientName],
          ["Alamat", s.shipAddress || req.advice?.shipAddress], ["Jumlah paket", s.packageCount ? String(s.packageCount) : ""],
          ["Berat kotor (kg)", s.grossWeightKg], ["No pengiriman", shipmentNoOf(s)],
        ]} />
      )}
    </PrintShell>
  )
}
