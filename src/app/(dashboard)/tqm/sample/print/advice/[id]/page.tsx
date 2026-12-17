"use client"

import { useParams } from "next/navigation"

import { errMsg, groupThousands, KV, PrintShell } from "@/components/tqm/sample/print/print-shell"
import { K7 } from "@/components/tqm/sample/request/advice-items-editor"
import { useTqmSampleRequest } from "@/hooks/finance/use-tqm-sample-request"

/** [id] = request id (SAMPLE). */
export default function AdvicePrintPage() {
  const id = Number(useParams<{ id: string }>().id) || 0
  const { data: req, isLoading, isError, error } = useTqmSampleRequest(id)
  const a = req?.advice
  return (
    <PrintShell title="Sample Advice" docName={req ? `Sample Advice ${req.requestNo || `#${req.requestId}`}` : undefined} loading={isLoading} error={isError || !a ? errMsg(error, "Sample advice tidak ditemukan") : undefined}>
      {req && a && (
        <>
          <KV rows={[
            ["No", req.requestNo], ["Customer", req.customerName], ["Dept", a.dept], ["Agent", a.agent], ["Contact", a.contactPerson],
            ["Country", a.country], ["Ship address", a.shipAddress], ["Send reason", a.sendReason],
          ]} />
          <h2>Items</h2>
          <table>
            <thead><tr>{["#", "Product", "Denier/Fil", "Qty", "Price", "HS code", "Net kg", "Shade"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {a.items.map((it) => (
                <tr key={it.itemId}>
                  <td>{it.lineNo}</td><td>{it.productName}</td><td>{[it.denier, it.filament].filter(Boolean).join("/")}</td>
                  <td>{it.qty} {it.qtyUom}</td><td>{groupThousands(it.price)}</td><td>{it.hsCode}</td><td>{it.netWeightKg}</td>
                  <td>{[it.shadeCode, it.shadeName].filter(Boolean).join(" ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2>Technical properties</h2>
          <table>
            <thead><tr><th>Property</th>{a.items.map((it) => <th key={it.itemId}>{it.productName || `#${it.lineNo}`}</th>)}</tr></thead>
            <tbody>
              {K7.map(([key, label]) => (
                <tr key={key}><td>{label}</td>{a.items.map((it) => <td key={it.itemId}>{it[key] || "-"}</td>)}</tr>
              ))}
            </tbody>
          </table>
          <h2>Total</h2>
          <KV rows={[
            ["Insurance", groupThousands(a.insuranceCost)], ["Domestic cost", groupThousands(a.domesticCost)],
            ["Est. selling price", groupThousands(a.estimatedSellingPrice)],
            ["Total invoice", `${a.currencyCode} ${groupThousands(a.totalInvoice)}`], ["Remarks", a.remarks],
          ]} />
        </>
      )}
    </PrintShell>
  )
}
