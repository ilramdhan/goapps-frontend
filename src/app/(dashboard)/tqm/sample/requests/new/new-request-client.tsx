"use client"

import { Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/common/page-header"
import { RequestEditor } from "@/components/tqm/sample/request/request-editor"
import { useTqmSampleRequest } from "@/hooks/finance/use-tqm-sample-request"
import { usePermissionContext } from "@/providers/permission-provider"

const Spinner = () => <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>

function Content() {
  const router = useRouter()
  const sp = useSearchParams()
  const { hasPermission } = usePermissionContext()
  const type = sp.get("type") === "SAMPLE" ? "SAMPLE" : "COLOR"
  const source = Number(sp.get("source")) || 0
  const src = useTqmSampleRequest(type === "SAMPLE" ? source : 0)

  if (!hasPermission("finance.tqmsample.request.create")) {
    return <p role="alert" className="text-sm text-destructive">You do not have permission to create requests.</p>
  }
  if (source > 0 && type === "SAMPLE" && src.isLoading) return <Spinner />
  const c = src.data?.color
  // Prefill a SAMPLE from its COLOR source: customer, product, shade. The first item carries product + shade.
  const initial = c
    ? {
        customer: { customerCode: src.data!.customerCode || null, customerName: src.data!.customerName },
        advice: { items: [{ lineNo: 1, productName: c.product, shadeId: c.shadeId, shadeCode: c.shadeCode, shadeName: c.shadeName }] },
      }
    : undefined

  return (
    <div className="space-y-6">
      <PageHeader title={type === "COLOR" ? "New Color request" : "New Sample request"}
        subtitle={source > 0 && c ? `Created from ${src.data?.requestNo || `#${source}`}` : "Saved as a draft; the number is issued on submit"} />
      <Card>
        <CardContent className="pt-6">
          <RequestEditor type={type} initial={initial as never} sourceRequestId={c ? source : undefined}
            onSaved={(id) => router.push(`/tqm/sample/requests/${id}`)} onCancel={() => router.push("/tqm/sample/requests")} />
        </CardContent>
      </Card>
    </div>
  )
}

export default function NewRequestClient() {
  return <Suspense fallback={<Spinner />}><Content /></Suspense>
}
