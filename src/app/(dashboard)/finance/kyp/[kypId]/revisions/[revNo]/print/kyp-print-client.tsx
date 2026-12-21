"use client"

import { ShieldAlert } from "lucide-react"

import { EmptyState } from "@/components/common"
import { KypPrintPage } from "@/components/finance/kyp/print"
import { usePermissionContext } from "@/providers/permission-provider"

export default function KypPrintClient({ kypId, revNo }: { kypId: number; revNo: number }) {
  const { hasPermission } = usePermissionContext()
  if (!hasPermission("finance.kyp.document.view")) {
    return <EmptyState icon={ShieldAlert} title="Access denied" description="You do not have permission to view KYP documents." />
  }
  if (!Number.isInteger(kypId) || kypId <= 0 || !Number.isInteger(revNo) || revNo < 0) return <EmptyState title="Revision not found" />
  return <KypPrintPage kypId={kypId} revNo={revNo} />
}
