"use client"

import { useEffect, type ReactNode } from "react"
import { Loader2, Printer } from "lucide-react"

import { Button } from "@/components/ui/button"
import "./print.css"

/** "1234.5600" -> "1,234.5600". String-only: money never becomes a JS number. */
export const groupThousands = (s: string) => s.replace(/^(-?\d+)/, (m) => m.replace(/\B(?=(\d{3})+(?!\d))/g, ","))

/** A4 sheet + a print button (window.print() runs on click only). Chrome is hidden by print.css. */
export function PrintShell({ title, docName, loading, error, children }: { title: string; /** Browser tab/PDF filename, e.g. "Label MGT-PD-002-2026". */ docName?: string; loading?: boolean; error?: string; children?: ReactNode }) {
  // The browser uses document.title as the default PDF filename ("/" is not filename-safe).
  const ready = !loading && !error
  useEffect(() => {
    if (!ready || !docName) return
    const prev = document.title
    document.title = docName.replace(/\//g, "-")
    return () => { document.title = prev }
  }, [ready, docName])

  if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>
  return (
    <div className="space-y-4">
      <div className="tqm-no-print flex justify-end">
        <Button onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Cetak / Simpan PDF</Button>
      </div>
      <div className="tqm-print-sheet">
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  )
}

export function KV({ rows }: { rows: [string, string | undefined][] }) {
  return (
    <table><tbody>
      {rows.map(([k, v]) => <tr key={k}><th className="w-1/3">{k}</th><td>{v || "-"}</td></tr>)}
    </tbody></table>
  )
}

export const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)
