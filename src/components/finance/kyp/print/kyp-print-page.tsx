"use client"

// KYP print page body (K009, KD-06): loads one revision and its master lists, shows the A4 landscape sheet with a
// print button. window.print() runs on click only; the browser's "Save as PDF" is the PDF export (no PDF library).

import { useEffect } from "react"
import Link from "next/link"
import { ArrowLeft, Loader2, Printer } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useKypRevision } from "@/hooks/finance/use-kyp"
import { useKypClassifications, useKypMaterialTypes, useKypProcessTypes } from "@/hooks/finance/use-kyp-master"
import { KypPrintSheet } from "./kyp-print-sheet"
import "./kyp-print.css"

const ALL = { page: 1, pageSize: 100, sortBy: "sort_order", sortOrder: "asc" }

export function KypPrintPage({ kypId, revNo }: { kypId: number; revNo: number }) {
  const revQ = useKypRevision(kypId, revNo)
  const { data: cls } = useKypClassifications(ALL)
  const { data: mts } = useKypMaterialTypes(ALL)
  const { data: pts } = useKypProcessTypes(ALL)
  const rev = revQ.data

  // The browser uses document.title as the default PDF filename.
  useEffect(() => {
    if (!rev) return
    const prev = document.title
    document.title = `KYP ${rev.kypName} rev ${rev.revNo}`.replace(/[\\/]/g, "-")
    return () => { document.title = prev }
  }, [rev])

  if (revQ.isLoading) return <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
  if (revQ.isError || !rev) {
    return <p role="alert" className="text-sm text-destructive">{revQ.error instanceof Error ? revQ.error.message : "Revision not found"}</p>
  }
  return (
    <div className="space-y-4">
      <div className="kyp-no-print flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5 text-xs">
          <Link href={`/finance/kyp/${kypId}?rev=${revNo}`}><ArrowLeft className="h-3.5 w-3.5" /> Back to KYP</Link>
        </Button>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">Set the paper to A4 landscape, margins default, then &quot;Save as PDF&quot; to export.</span>
          <Button onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Cetak / Simpan PDF</Button>
        </div>
      </div>
      <div className="kyp-print-scroll">
        <KypPrintSheet revision={rev} classifications={cls?.data ?? []} materialTypes={mts?.data ?? []} processTypes={pts?.data ?? []} />
      </div>
    </div>
  )
}
