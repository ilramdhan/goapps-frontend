"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"

import { StatusBadge } from "@/components/common"
import { PageHeader } from "@/components/common/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ActionBar } from "@/components/tqm/sample/request/action-bar"
import { AdviceForm } from "@/components/tqm/sample/request/advice-form"
import { AttachmentsSection } from "@/components/tqm/sample/request/attachments-section"
import { ColorForm } from "@/components/tqm/sample/request/color-form"
import { LabSection } from "@/components/tqm/sample/request/lab-section"
import { ShipmentSection } from "@/components/tqm/sample/request/shipment-section"
import { RequestEditor } from "@/components/tqm/sample/request/request-editor"
import { StatusTimeline } from "@/components/tqm/sample/request/status-timeline"
import { useTqmSampleRequest, useTqmSampleRequestHistory } from "@/hooks/finance/use-tqm-sample-request"
import { usePermissionContext } from "@/providers/permission-provider"
import { statusCode, typeCode, typeLabel } from "@/types/finance/tqm-sample-request"

export default function RequestDetailClient({ requestId }: { requestId: number }) {
  const router = useRouter()
  const { hasPermission } = usePermissionContext()
  const { data: req, isLoading, isError, error } = useTqmSampleRequest(requestId)
  const history = useTqmSampleRequestHistory(requestId)
  const [editing, setEditing] = useState(false)

  if (isLoading) return <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
  if (isError || !req) {
    return <p role="alert" className="text-sm text-destructive">{error instanceof Error ? error.message : "Request not found"}</p>
  }
  const type = typeCode(req.type) as "COLOR" | "SAMPLE"
  const status = statusCode(req.status)
  const noop = () => {}

  return (
    <div className="space-y-6">
      <PageHeader title={`${typeLabel(req.type)} request ${req.requestNo || `(draft #${req.requestId})`}`}
        subtitle={`${req.customerName}${req.isProspect ? " (prospect)" : ""} · revision ${req.revision}`}>
        <StatusBadge status={status} />
        {req.requestNo && (
          <Button asChild variant="outline">
            <Link href={`/tqm/sample/print/${type === "COLOR" ? "request" : "advice"}/${req.requestId}`} target="_blank">Cetak</Link>
          </Button>
        )}
        <Button asChild variant="outline"><Link href="/tqm/sample/requests">Back to list</Link></Button>
      </PageHeader>

      {!editing && (
        <ActionBar request={req} onEdit={() => setEditing(true)} onDuplicated={(id) => router.push(`/tqm/sample/requests/${id}`)} />
      )}
      {!editing && type === "COLOR" && status === "APPROVED" && hasPermission("finance.tqmsample.request.create") && (
        <Button asChild variant="secondary"><Link href={`/tqm/sample/requests/new?type=SAMPLE&source=${req.requestId}`}>Buat SAMPLE dari COLOR</Link></Button>
      )}

      {!editing && type === "COLOR" && hasPermission("finance.tqmsample.labtrial.view") && (
        <LabSection request={req} onSampleCreated={(id) => router.push(`/tqm/sample/requests/${id}`)} />
      )}
      {!editing && hasPermission("finance.tqmsample.shipment.view") && <ShipmentSection request={req} />}
      {!editing && hasPermission("finance.tqmsample.attachment.view") && <AttachmentsSection request={req} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader><CardTitle className="text-sm font-semibold">Detail</CardTitle></CardHeader>
          <CardContent>
            {editing ? (
              <RequestEditor type={type} existing={req} onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
            ) : type === "COLOR" ? (
              req.color && <ColorForm value={req.color} onChange={noop} disabled />
            ) : (
              req.advice && <AdviceForm value={req.advice} onChange={noop} disabled />
            )}
          </CardContent>
        </Card>
        <Card className="self-start">
          <CardHeader><CardTitle className="text-sm font-semibold">History</CardTitle></CardHeader>
          <CardContent><StatusTimeline entries={history.data ?? []} /></CardContent>
        </Card>
      </div>
    </div>
  )
}
