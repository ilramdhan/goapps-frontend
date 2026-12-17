"use client"

import { useRef, useState } from "react"
import { Download, Loader2, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useDeleteAttachment, useDownloadAttachment, useTqmSampleAttachments, useUploadAttachment } from "@/hooks/finance/use-tqm-sample-attachment"
import { useTqmSampleLabTrialsByRequest } from "@/hooks/finance/use-tqm-sample-lab"
import { canDeleteAttachment } from "@/lib/tqm/request-actions"
import { usePermission } from "@/lib/hooks/use-permission"
import { useAuth } from "@/providers/auth-provider"
import { typeCode, type TqmSampleRequest } from "@/types/finance/tqm-sample-request"
import { validateAttachmentFile, type TqmSampleAttachment } from "@/types/finance/tqm-sample-shipment"

const REQUEST_LEVEL = "0"
const fmtSize = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

/** Files of a request (image/PDF, max 10 MB). A file may be tied to a lab variant; LAB-only users do not see external-trial files (backend). */
export function AttachmentsSection({ request }: { request: TqmSampleRequest }) {
  const { roles, permissions, hasPermission } = usePermission()
  const { user } = useAuth()
  const me = { userId: user?.userId ?? "", roles, permissions: Array.from(permissions) }
  const list = useTqmSampleAttachments(request.requestId)
  const trials = useTqmSampleLabTrialsByRequest(request.requestId, typeCode(request.type) === "COLOR" && hasPermission("finance.tqmsample.labtrial.view"))
  const upload = useUploadAttachment()
  const remove = useDeleteAttachment()
  const download = useDownloadAttachment()
  const input = useRef<HTMLInputElement>(null)
  const [variantId, setVariantId] = useState(REQUEST_LEVEL)
  const [deleting, setDeleting] = useState<TqmSampleAttachment | null>(null)

  const variants = (trials.data ?? []).flatMap((t) => t.variants.map((v) => ({ id: v.variantId, label: `${t.trialNo || `Trial #${t.trialId}`} / ${v.devNo}` })))
  const label = (id: number) => (id === 0 ? "Request" : variants.find((v) => v.id === id)?.label ?? `Varian #${id}`)
  const canUpload = hasPermission("finance.tqmsample.attachment.create")

  const onPick = (file: File | undefined) => {
    if (!file) return
    const err = validateAttachmentFile(file)
    if (err) toast.error(err)
    else upload.mutate({ requestId: request.requestId, variantId: Number(variantId), file })
    if (input.current) input.current.value = "" // allow re-picking the same file
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-sm font-semibold">Lampiran</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">Gambar atau PDF, maks 10 MB per file.</p>
        </div>
        {canUpload && (
          <div className="flex flex-wrap items-center gap-2">
            {variants.length > 0 && (
              <Select value={variantId} onValueChange={setVariantId}>
                <SelectTrigger className="w-48" aria-label="Lampiran untuk"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={REQUEST_LEVEL}>Request</SelectItem>
                  {variants.map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <input ref={input} type="file" accept="image/jpeg,image/png,image/gif,image/webp,application/pdf" className="sr-only" aria-label="Pilih file lampiran" onChange={(e) => onPick(e.target.files?.[0])} />
            <Button size="sm" variant="outline" disabled={upload.isPending} onClick={() => input.current?.click()}>
              {upload.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Upload className="mr-1 h-4 w-4" />}Unggah
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        {list.isLoading && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Memuat...</div>}
        {list.isError && <p role="alert" className="text-sm text-destructive">{list.error instanceof Error ? list.error.message : "Gagal memuat lampiran"}</p>}
        {!list.isLoading && (list.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Belum ada lampiran.</p>}
        {(list.data ?? []).map((a) => (
          <div key={a.attachmentId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
            <div className="min-w-0">
              <div className="truncate font-medium">{a.filename}</div>
              <div className="text-xs text-muted-foreground">{label(a.variantId)} · {fmtSize(a.sizeBytes)}</div>
            </div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" aria-label={`Unduh ${a.filename}`} disabled={download.isPending} onClick={() => void download.download(a.attachmentId)}><Download className="h-4 w-4" /></Button>
              {canDeleteAttachment(a, me) && (
                <Button size="icon" variant="ghost" aria-label={`Hapus ${a.filename}`} onClick={() => setDeleting(a)}><Trash2 className="h-4 w-4" /></Button>
              )}
            </div>
          </div>
        ))}
      </CardContent>
      <ConfirmDialog open={!!deleting} title="Hapus lampiran" description={`"${deleting?.filename ?? ""}" akan dihapus.`} confirmText="Hapus" variant="destructive" cancelText="Batal"
        isLoading={remove.isPending} onOpenChange={(o) => !o && setDeleting(null)}
        onConfirm={() => { if (deleting) remove.mutate(deleting.attachmentId, { onSettled: () => setDeleting(null) }) }} />
    </Card>
  )
}
