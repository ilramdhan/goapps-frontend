"use client"

// KYP detail: header, action bar, revision history and the revision editor.
// The shown revision comes from ?rev= (default: newest). Only the DRAFT is editable (KD-03); RELEASED and
// SUPERSEDED render the same editor read-only. Release = update permission, duplicate = create.

import { useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, CopyPlus, FilePlus2, Loader2, Printer, Rocket, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState, StatusBadge } from "@/components/common"
import { ConfirmDialog } from "@/components/shared"
import { KypRevisionEditor } from "./kyp-revision-editor"
import { DuplicateKypDialog } from "./kyp-dialogs"
import {
  useCreateKypRevision,
  useDeleteKypDraft,
  useKyp,
  useKypRevision,
  useReleaseKypRevision,
  useSaveKypRevision,
} from "@/hooks/finance/use-kyp"
import { useKypClassifications, useKypMaterialTypes, useKypProcessTypes } from "@/hooks/finance/use-kyp-master"
import { usePermissionContext } from "@/providers/permission-provider"
import { KypRevisionStatus, kypStatusCode, type KypRevisionSummary } from "@/types/finance/kyp"
import { cn } from "@/lib/utils"

const ALL = { page: 1, pageSize: 100, sortBy: "sort_order", sortOrder: "asc" }

function fmt(t: string | undefined) {
  return t ? new Date(t).toLocaleString() : "-"
}

export function KypDetail({ kypId }: { kypId: number }) {
  const router = useRouter()
  const sp = useSearchParams()
  const { hasPermission } = usePermissionContext()
  const canUpdate = hasPermission("finance.kyp.document.update")
  const canCreate = hasPermission("finance.kyp.document.create")
  const canDelete = hasPermission("finance.kyp.document.delete")
  const canView = hasPermission("finance.kyp.document.view")

  const kypQ = useKyp(kypId)
  const kyp = kypQ.data?.data
  const revisions = kypQ.data?.revisions ?? []
  // ?rev= picks a revision of the history; anything else (missing, "abc", unknown number) falls back to the newest.
  const revParamNo = Number(sp.get("rev") ?? "")
  const revParamValid = sp.get("rev") !== null && sp.get("rev") !== "" && Number.isInteger(revParamNo) &&
    revisions.some((r) => r.revNo === revParamNo)
  const revNo = revParamValid ? revParamNo : (kyp?.latestRevNo ?? -1)
  const revQ = useKypRevision(kyp ? kypId : 0, revNo)
  const rev = revQ.data

  const { data: cls } = useKypClassifications(ALL)
  const { data: mts } = useKypMaterialTypes(ALL)
  const { data: pts } = useKypProcessTypes(ALL)

  const saveM = useSaveKypRevision()
  const releaseM = useReleaseKypRevision()
  const createRevM = useCreateKypRevision()
  const deleteM = useDeleteKypDraft()

  const [dirty, setDirty] = useState(false)
  const [confirm, setConfirm] = useState<"release" | "delete" | null>(null)
  const [dupOpen, setDupOpen] = useState(false)
  const [pendingRev, setPendingRev] = useState<number | null>(null)

  const goRev = (n: number) => router.replace(`/finance/kyp/${kypId}?rev=${n}`)
  // Switching revision from the history drops unsaved edits: ask first.
  const selectRev = (n: number) => {
    if (n === rev?.revNo) return
    if (dirty) setPendingRev(n)
    else goRev(n)
  }

  if (kypQ.isLoading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
  }
  if (!kyp) {
    return (
      <EmptyState title="KYP not found" description={kypQ.error instanceof Error ? kypQ.error.message : "It may have been deleted."}
        action={<Button asChild variant="outline"><Link href="/finance/kyp">Back to list</Link></Button>} />
    )
  }

  const isDraft = rev?.status === KypRevisionStatus.KYP_REVISION_STATUS_DRAFT
  const editable = isDraft && canUpdate
  const latestReleased = !kyp.hasDraft && kyp.latestStatus === KypRevisionStatus.KYP_REVISION_STATUS_RELEASED
  const busy = saveM.isPending || releaseM.isPending || createRevM.isPending || deleteM.isPending

  return (
    <div className="space-y-6">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5 text-xs">
            <Link href="/finance/kyp"><ArrowLeft className="h-3.5 w-3.5" /> KYP list</Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-xl font-bold">{kyp.name}</h1>
            {rev && <span className="text-sm text-muted-foreground">rev {rev.revNo}</span>}
            {rev && <StatusBadge status={kypStatusCode(rev.status)} type="kyp" />}
          </div>
          {kyp.duplicatedFromName && (
            <p className="text-xs text-muted-foreground">
              Duplicated from <Link className="underline" href={`/finance/kyp/${kyp.duplicatedFromKypId}`}>{kyp.duplicatedFromName}</Link>
              {kyp.duplicateNote && <>: {kyp.duplicateNote}</>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canView && rev && (
            // Opens the print page (KD-06) for the shown revision; the page has the window.print() button.
            <Button asChild variant="outline">
              <Link href={`/finance/kyp/${kypId}/revisions/${rev.revNo}/print`} target="_blank">
                <Printer className="mr-2 h-4 w-4" /> Cetak
              </Link>
            </Button>
          )}
          {isDraft && canUpdate && (
            <Button disabled={busy || dirty} title={dirty ? "Save the draft first" : undefined} onClick={() => setConfirm("release")}>
              <Rocket className="mr-2 h-4 w-4" /> Release
            </Button>
          )}
          {isDraft && canDelete && (
            <Button variant="outline" disabled={busy} onClick={() => setConfirm("delete")}>
              <Trash2 className="mr-2 h-4 w-4" /> Delete draft
            </Button>
          )}
          {latestReleased && canUpdate && (
            <Button disabled={busy} onClick={() =>
              createRevM.mutate({ kypId }, { onSuccess: (r) => r && goRev(r.revNo) })}>
              {createRevM.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FilePlus2 className="mr-2 h-4 w-4" />}
              Create revision
            </Button>
          )}
          {canCreate && (
            <Button variant="outline" disabled={busy || dirty} title={dirty ? "Save the draft first" : undefined} onClick={() => setDupOpen(true)}>
              <CopyPlus className="mr-2 h-4 w-4" /> Duplicate
            </Button>
          )}
        </div>
      </div>

      {kyp.hasDraft && rev && !isDraft && (
        <div role="status" className="rounded-md border bg-muted/40 p-3 text-sm">
          A newer DRAFT exists (rev {kyp.latestRevNo}).{" "}
          <button type="button" className="underline" onClick={() => selectRev(kyp.latestRevNo)}>Open the draft</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-9">
          {revQ.isLoading && <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}
          {revQ.isError && (
            <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
              {revQ.error instanceof Error ? revQ.error.message : "Failed to load revision"}
            </div>
          )}
          {rev && (
            <KypRevisionEditor revision={rev} readOnly={!editable}
              classifications={cls?.data ?? []} materialTypes={mts?.data ?? []} processTypes={pts?.data ?? []}
              saving={saveM.isPending} onDirtyChange={setDirty}
              onSave={editable ? (p) => saveM.mutateAsync(p) : undefined} />
          )}
        </div>
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <RevisionHistory revisions={revisions} current={rev?.revNo} onSelect={selectRev} />
        </div>
      </div>

      <ConfirmDialog open={confirm === "release"} onOpenChange={(o) => !o && setConfirm(null)} title={`Release rev ${rev?.revNo ?? ""}`}
        description="The revision becomes read-only. The previous released revision (if any) becomes SUPERSEDED."
        confirmText="Release" isLoading={releaseM.isPending}
        onConfirm={() => void (rev && releaseM.mutate({ kypId, revNo: rev.revNo }, { onSettled: () => setConfirm(null) }))} />
      <ConfirmDialog open={confirm === "delete"} onOpenChange={(o) => !o && setConfirm(null)} title={`Delete DRAFT rev ${rev?.revNo ?? ""}`}
        variant="destructive" confirmText="Delete" isLoading={deleteM.isPending}
        description={revisions.length <= 1 ? `This is the only revision: the KYP "${kyp.name}" is deleted too.` : "The DRAFT and its unsaved and saved changes are removed. Released revisions stay."}
        onConfirm={() => void (rev && deleteM.mutate({ kypId, revNo: rev.revNo }, {
          onSuccess: (r) => {
            setConfirm(null)
            if (r.kypDeleted) router.push("/finance/kyp")
            else router.replace(`/finance/kyp/${kypId}`)
          },
          onError: () => setConfirm(null),
        }))} />
      <ConfirmDialog open={pendingRev !== null} onOpenChange={(o) => !o && setPendingRev(null)} title="Discard unsaved changes?"
        description={`The draft has unsaved changes. Opening rev ${pendingRev ?? ""} discards them.`}
        variant="warning" confirmText="Discard and open"
        onConfirm={() => {
          if (pendingRev !== null) goRev(pendingRev)
          setPendingRev(null)
          setDirty(false)
        }} />
      <DuplicateKypDialog open={dupOpen} onOpenChange={setDupOpen}
        source={{ kypId, name: kyp.name, revNo: revParamValid && rev ? rev.revNo : undefined }}
        onDuplicated={(id) => { setDupOpen(false); router.push(`/finance/kyp/${id}`) }} />
    </div>
  )
}

function RevisionHistory({ revisions, current, onSelect }: { revisions: KypRevisionSummary[]; current?: number; onSelect: (n: number) => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Revision history</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="space-y-2">
          {revisions.map((r) => (
            <li key={r.revisionId}>
              <button type="button" aria-current={r.revNo === current ? "true" : undefined}
                onClick={() => onSelect(r.revNo)}
                className={cn("w-full rounded-md border p-2 text-left text-sm hover:bg-muted/50", r.revNo === current && "border-primary bg-muted/40")}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">Rev {r.revNo}</span>
                  <StatusBadge status={kypStatusCode(r.status)} type="kyp" size="sm" />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {r.releasedAt ? `Released ${fmt(r.releasedAt)}${r.releasedBy ? ` by ${r.releasedBy}` : ""}` : `Created ${fmt(r.audit?.createdAt)}`}
                </p>
              </button>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}
