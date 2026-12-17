"use client"

import { Suspense } from "react"
import { useParams, useSearchParams } from "next/navigation"

import { errMsg, KV, PrintShell } from "@/components/tqm/sample/print/print-shell"
import { useTqmSampleLabTrialsByRequest } from "@/hooks/finance/use-tqm-sample-lab"

/** [id] = request id (no get-trial-by-id hook); ?trial=<trialId> picks a trial, default the latest. Surat ke supplier. */
export default function LabTrialPrintPage() {
  return <Suspense><LabTrialPrint /></Suspense>
}

function LabTrialPrint() {
  const id = Number(useParams<{ id: string }>().id) || 0
  const trialId = Number(useSearchParams().get("trial")) || 0
  const { data, isLoading, isError, error } = useTqmSampleLabTrialsByRequest(id)
  const list = data ?? []
  const t = trialId ? list.find((x) => x.trialId === trialId) : list.reduce<(typeof list)[number] | undefined>((a, b) => (!a || b.trialId > a.trialId ? b : a), undefined)
  return (
    <PrintShell title="Surat Trial ke Supplier" docName={t ? `Surat Trial ${t.trialNo || `#${t.trialId}`}` : undefined} loading={isLoading} error={isError || !t ? errMsg(error, "Trial tidak ditemukan") : undefined}>
      {t && (
        <KV rows={[
          ["No trial", t.trialNo], ["No request", t.requestNo], ["Supplier", t.supplier?.name], ["Ref", [t.refName, t.refCode].filter(Boolean).join(" / ")],
          ["Matching product", t.matchingProduct], ["POY (kg)", t.poyKg], ["Qty bobbin", t.qtyBobbin ? String(t.qtyBobbin) : ""],
          ["Tanggal kirim", t.sentAt ? new Date(t.sentAt).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : ""], ["Catatan", t.note],
        ]} />
      )}
    </PrintShell>
  )
}
