"use client"

import { Suspense } from "react"
import { Loader2, ShieldAlert } from "lucide-react"

import { EmptyState } from "@/components/common"
import { KypDetail } from "@/components/finance/kyp/document/kyp-detail"
import { usePermissionContext } from "@/providers/permission-provider"

export default function KypDetailClient({ kypId }: { kypId: number }) {
  const { hasPermission } = usePermissionContext()
  if (!hasPermission("finance.kyp.document.view")) {
    return <EmptyState icon={ShieldAlert} title="Access denied" description="You do not have permission to view KYP documents." />
  }
  if (!Number.isInteger(kypId) || kypId <= 0) return <EmptyState title="KYP not found" />
  return (
    <Suspense fallback={<div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
      <KypDetail kypId={kypId} />
    </Suspense>
  )
}
