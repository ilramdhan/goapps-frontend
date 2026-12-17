"use client"

import { useParams } from "next/navigation"

import { errMsg, KV, PrintShell } from "@/components/tqm/sample/print/print-shell"
import { useTqmSampleRequest } from "@/hooks/finance/use-tqm-sample-request"

/** [id] = request id (COLOR). */
export default function RequestPrintPage() {
  const id = Number(useParams<{ id: string }>().id) || 0
  const { data: req, isLoading, isError, error } = useTqmSampleRequest(id)
  const c = req?.color
  return (
    <PrintShell title="Sample Development Format" docName={req ? `Sample Development ${req.requestNo || `#${req.requestId}`}` : undefined} loading={isLoading} error={isError || !c ? errMsg(error, "Request COLOR tidak ditemukan") : undefined}>
      {req && c && (
        <>
          <KV rows={[
            ["No", req.requestNo], ["Customer", req.customerName], ["Requester", req.requesterName], ["Product", c.product],
            ["Sample form", c.sampleForm], ["Shade", [c.shadeCode, c.shadeName].filter(Boolean).join(" ")],
            ["Priority", c.priority], ["Reference", c.reference], ["Potential", c.potential],
          ]} />
          <h2>Spesifikasi</h2>
          <table>
            <thead><tr><th>Item</th><th>Customer</th><th>MGT</th></tr></thead>
            <tbody>
              {([
                ["Polymer", c.customerPolymer, c.mgtPolymer], ["Luster", c.customerLuster, c.mgtLuster],
                ["Cross section", c.customerCrossSection, c.mgtCrossSection], ["Denier", c.customerDenier, c.mgtDenier],
                ["Fastness", c.customerFastness, c.mgtFastness], ["End use", c.customerEndUse, c.mgtEndUse],
                ["Matching", c.customerMatching, c.mgtMatching], ["Light source", c.customerLightSource, c.mgtLightSource],
                ["Dosing", c.customerDosing, c.mgtDosing],
              ] as [string, string, string][]).map(([k, cu, m]) => <tr key={k}><td>{k}</td><td>{cu || "-"}</td><td>{m || "-"}</td></tr>)}
            </tbody>
          </table>
          <h2>Catatan</h2>
          <p className="whitespace-pre-wrap">{c.notes || "-"}</p>
        </>
      )}
    </PrintShell>
  )
}
