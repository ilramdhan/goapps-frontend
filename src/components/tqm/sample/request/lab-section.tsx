"use client"

import { useState } from "react"
import { FlaskConical, Loader2 } from "lucide-react"

import { StatusBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useCreateSampleFromColor, useTqmSampleLabTrialsByRequest, useTrialAction } from "@/hooks/finance/use-tqm-sample-lab"
import { availableActions, canMakeSampleFromColor, trialActions } from "@/lib/tqm/request-actions"
import { usePermission } from "@/lib/hooks/use-permission"
import { useAuth } from "@/providers/auth-provider"
import { isInternalTrial, isTrialCompletable, resultCode, resultLabel, trialStatusCode, trialStatusLabel, type TqmSampleLabTrial } from "@/types/finance/tqm-sample-lab"
import { statusCode, typeCode, type TqmSampleRequest } from "@/types/finance/tqm-sample-request"
import { LabResultsEditor } from "./lab-results-editor"
import { ReasonDialog } from "./reason-dialog"
import { SendToLabDialog } from "./send-to-lab-dialog"

/** Lab trials of a COLOR request. A LAB-only user sees internal-supplier trials only (the backend filters). */
export function LabSection({ request, onSampleCreated }: { request: TqmSampleRequest; onSampleCreated: (id: number) => void }) {
  const { roles, permissions } = usePermission()
  const { user } = useAuth()
  const me = { userId: user?.userId ?? "", roles, permissions: Array.from(permissions) }
  const trials = useTqmSampleLabTrialsByRequest(request.requestId)
  const action = useTrialAction()
  const fromColor = useCreateSampleFromColor()
  const [sendOpen, setSendOpen] = useState(false)
  const [completing, setCompleting] = useState<TqmSampleLabTrial | null>(null)
  // Trials whose results editor has unsaved changes: completing them would drop the edits.
  const [dirtyIds, setDirtyIds] = useState<number[]>([])
  const setDirty = (trialId: number, dirty: boolean) =>
    setDirtyIds((ids) => (ids.includes(trialId) === dirty ? ids : dirty ? [...ids, trialId] : ids.filter((i) => i !== trialId)))

  const canSend = availableActions({ status: statusCode(request.status), requester: request.requester, type: typeCode(request.type) }, me).includes("sendToLab")
  const list = trials.data ?? []
  if (!canSend && list.length === 0) return null

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-semibold">Lab trial</CardTitle>
        {canSend && <Button size="sm" variant="outline" onClick={() => setSendOpen(true)}><FlaskConical className="mr-1 h-4 w-4" />Kirim ke lab</Button>}
      </CardHeader>
      <CardContent className="space-y-4">
        {trials.isLoading && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Memuat...</div>}
        {trials.isError && <p role="alert" className="text-sm text-destructive">{trials.error instanceof Error ? trials.error.message : "Gagal memuat trial"}</p>}
        {list.map((t) => {
          const code = trialStatusCode(t.status)
          const acts = trialActions({ status: code, internal: isInternalTrial(t) }, me)
          const completable = isTrialCompletable(t)
          const unsaved = dirtyIds.includes(t.trialId)
          return (
            <div key={t.trialId} className="space-y-3 rounded-md border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-medium">{t.trialNo || `Trial #${t.trialId}`}</span>
                <StatusBadge status={code} size="sm" />
                <span className="text-xs text-muted-foreground">{trialStatusLabel(t.status)}</span>
                {/* show name + internal/external only (supplier.is_active is available but not rendered) */}
                <span className="text-sm">{t.supplier?.name ?? "-"}{t.supplier ? (t.supplier.isInternal ? " (internal)" : " (eksternal)") : ""}</span>
                {t.receiptNo && <span className="font-mono text-xs text-muted-foreground">Terima: {t.receiptNo}</span>}
                <Button asChild size="sm" variant="outline" className="ml-auto">
                  <a href={`/tqm/sample/print/lab-trial/${request.requestId}?trial=${t.trialId}`} target="_blank" rel="noreferrer">Cetak surat</a>
                </Button>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                <Info label="Ref" value={[t.refName, t.refCode].filter(Boolean).join(" / ")} />
                <Info label="Matching product" value={t.matchingProduct} />
                <Info label="POY (kg)" value={t.poyKg} />
                <Info label="Qty bobbin" value={t.qtyBobbin ? String(t.qtyBobbin) : ""} />
              </dl>
              {t.note && (
                <div className="text-sm">
                  <p className="text-xs text-muted-foreground">Catatan selesai trial</p>
                  <p className="whitespace-pre-wrap break-words">{t.note}</p>
                </div>
              )}
              {code === "ACCEPTED" && acts.includes("save") ? (
                <LabResultsEditor trial={t} onDirtyChange={(d) => setDirty(t.trialId, d)} />
              ) : (
                <VariantTable trial={t} canSample={code === "DONE" && statusCode(request.status) !== "CANCELLED" && canMakeSampleFromColor(me)} pending={fromColor.isPending}
                  onSample={(variantId) => fromColor.mutate({ colorRequestId: request.requestId, variantId }, { onSuccess: (r) => onSampleCreated(r.requestId) })} />
              )}
              {acts.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {acts.includes("accept") && <Button size="sm" disabled={action.isPending} onClick={() => action.mutate({ trialId: t.trialId, action: "accept" })}>Terima trial</Button>}
                  {acts.includes("complete") && (
                    <Button size="sm" disabled={action.isPending || !completable || unsaved} onClick={() => setCompleting(t)}>Selesaikan trial</Button>
                  )}
                  {acts.includes("complete") && unsaved && <span className="text-xs text-muted-foreground">Simpan hasil dulu sebelum menyelesaikan trial.</span>}
                  {acts.includes("complete") && !unsaved && !completable && <span className="text-xs text-muted-foreground">Simpan minimal 1 varian dengan hasil di setiap varian dulu.</span>}
                </div>
              )}
            </div>
          )
        })}
        {!trials.isLoading && list.length === 0 && <p className="text-sm text-muted-foreground">Belum ada trial.</p>}
      </CardContent>
      <SendToLabDialog request={request} open={sendOpen} onOpenChange={setSendOpen} />
      <ReasonDialog open={!!completing} onOpenChange={(o) => !o && setCompleting(null)} title="Selesaikan trial" label="Catatan"
        description="Nomor terima diterbitkan dan request pindah ke RESULT." isLoading={action.isPending} submitText="Selesaikan"
        onConfirm={(note) => completing && action.mutate({ trialId: completing.trialId, action: "complete", note }, { onSuccess: () => setCompleting(null) })} />
    </Card>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="space-y-0.5"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words">{value || "-"}</dd></div>
}

function VariantTable({ trial, canSample, pending, onSample }: { trial: TqmSampleLabTrial; canSample: boolean; pending: boolean; onSample: (variantId: number) => void }) {
  if (trial.variants.length === 0) return <p className="text-sm text-muted-foreground">Belum ada varian.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            {["Dev No", "Shade", "Dosing", "MB LDR", "TR No", "Hasil", "Catatan"].map((h) => <th key={h} className="px-2 pb-1 font-normal">{h}</th>)}
            <th className="w-32"><span className="sr-only">Aksi</span></th>
          </tr>
        </thead>
        <tbody>
          {trial.variants.map((v) => (
            <tr key={v.variantId} className="border-t">
              <td className="px-2 py-1">{v.devNo}{v.devName ? ` - ${v.devName}` : ""}</td>
              <td className="px-2 py-1">{[v.shadeCode, v.shadeName].filter(Boolean).join(" ") || "-"}</td>
              <td className="px-2 py-1">{v.dosingRange || "-"}</td>
              <td className="px-2 py-1">{v.mbLdr || "-"}</td>
              <td className="px-2 py-1">{v.trNo || "-"}</td>
              <td className="px-2 py-1">{resultLabel(v.result)}</td>
              <td className="px-2 py-1">{v.notes || "-"}</td>
              <td className="px-2 py-1 text-right">
                {canSample && resultCode(v.result) === "OK" && (
                  <Button size="sm" variant="secondary" disabled={pending} onClick={() => onSample(v.variantId)}>Buat SAMPLE</Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
