"use client"

import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog"
import { useAckErpWarnings, useExportErpManualSample } from "@/hooks/finance/use-erp-integration"
import { usePermission } from "@/lib/hooks/use-permission"
import type { ErpBatch } from "@/types/finance/erp-integration"

import { ErpCurrencySanityCard } from "../erp-currency-sanity-card"

type Obj = Record<string, unknown>

const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v)

export function parseSummary(json: string): Obj {
  try {
    const v = JSON.parse(json || "{}")
    return isObj(v) ? v : {}
  } catch {
    return {}
  }
}

const humanize = (k: string) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/

function fmtValue(k: string, v: unknown): string {
  if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString("en-US") : v.toLocaleString("en-US", { maximumFractionDigits: 5 })
  if (typeof v === "boolean") return v ? "Yes" : "No"
  if (v === null || v === undefined || v === "") return "—"
  if (typeof v === "string" && (k.endsWith("_at") || ISO.test(v))) {
    const d = new Date(v)
    if (!Number.isNaN(d.getTime())) return d.toLocaleString()
  }
  return String(v)
}

function badgeClass(status: string): string {
  if (status === "OK" || status === "Yes") return "bg-green-100 text-green-800"
  if (/^(NO_|INVALID|DUP|NOT_)/.test(status)) return "bg-red-100 text-red-800"
  return ""
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "bad" | "ok" }) {
  return (
    <Card className="p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-lg font-semibold tabular-nums ${tone === "bad" ? "text-destructive" : ""}`}>{value}</div>
    </Card>
  )
}

function Counts({ counts }: { counts: Obj }) {
  const entries = Object.entries(counts)
  if (entries.length === 0) return null
  return (
    <div className="flex flex-wrap gap-2">
      {entries.map(([k, v]) => (
        <Badge key={k} variant="outline" className={badgeClass(k)}>
          {k}: {fmtValue(k, v)}
        </Badge>
      ))}
    </div>
  )
}

/** Generic key/value renderer: scalars as KPI-ish rows, nested objects as sub lists, arrays as counts. */
function KeyValues({ data }: { data: Obj }) {
  return (
    <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      {Object.entries(data).map(([k, v]) => (
        <div key={k} className={isObj(v) || Array.isArray(v) ? "sm:col-span-2" : "flex justify-between gap-2"}>
          <dt className="text-muted-foreground">{humanize(k)}</dt>
          <dd className="break-all font-mono text-xs">
            {isObj(v) ? (
              <div className="ml-3 mt-1 border-l pl-3">
                <KeyValues data={v} />
              </div>
            ) : Array.isArray(v) ? (
              <span>{v.length} item(s)</span>
            ) : (
              fmtValue(k, v)
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Section({ title, runAt, status, children }: { title: string; runAt?: unknown; status?: unknown; children: React.ReactNode }) {
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        {typeof status === "string" && status && <Badge variant="outline">{status}</Badge>}
        {typeof runAt === "string" && runAt && <span className="text-xs text-muted-foreground">{fmtValue("run_at", runAt)}</span>}
      </div>
      {children}
    </Card>
  )
}

const num = (v: unknown) => (typeof v === "number" ? v : 0)
const asObj = (v: unknown): Obj => (isObj(v) ? v : {})

function CoverageSection({ d }: { d: Obj }) {
  const blocking = num(d.blocking)
  return (
    <Section title="Coverage" runAt={d.run_at} status={d.batch_status}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="All OK" value={d.all_ok ? "Yes" : "No"} tone={d.all_ok ? "ok" : "bad"} />
        <Kpi label="Combos" value={fmtValue("combos", d.combos)} />
        <Kpi label="Total qty (kg)" value={fmtValue("qty_kg", d.qty_kg)} />
        <Kpi label="Blocking" value={fmtValue("blocking", d.blocking)} tone={blocking > 0 ? "bad" : undefined} />
        {d.ambiguous !== undefined && <Kpi label="Ambiguous" value={fmtValue("ambiguous", d.ambiguous)} />}
      </div>
      <Counts counts={asObj(d.counts)} />
    </Section>
  )
}

function DeriveSection({ d }: { d: Obj }) {
  return (
    <Section title="Derive" runAt={d.run_at} status={d.batch_status}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Rows" value={fmtValue("rows", d.rows)} />
        <Kpi label="Errors" value={fmtValue("errors", d.errors)} tone={num(d.errors) > 0 ? "bad" : undefined} />
        <Kpi label="Warnings" value={fmtValue("warnings", d.warnings)} />
        <Kpi label="Sum std cost" value={fmtValue("sum_std", d.sum_std)} />
        <Kpi label="Sum conversion" value={fmtValue("sum_conv", d.sum_conv)} />
        <Kpi label="Sum PVL" value={fmtValue("sum_pvl", d.sum_pvl)} />
      </div>
      <Counts counts={asObj(d.counts)} />
      {typeof d.rule_hash === "string" && <p className="break-all text-xs text-muted-foreground">Rule hash: <span className="font-mono">{d.rule_hash}</span></p>}
    </Section>
  )
}

/** Ack button: shown while the latest validate run needs an ack for its exact warning set. */
function AckWarnings({ batch, d }: { batch: ErpBatch; d: Obj }) {
  const { hasPermission } = usePermission()
  const ack = useAckErpWarnings()
  const [open, setOpen] = useState(false)
  const hash = typeof d.warning_set_hash === "string" ? d.warning_set_hash : ""
  if (batch.mode === "SHADOW" || d.needs_ack !== true || d.acked === true || !hash) return null
  if (!hasPermission("finance.cost.erpintegration.approve")) return null
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} disabled={ack.isPending}>
        Acknowledge {fmtValue("warnings", d.warnings)} warning(s)
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Acknowledge warnings"
        description={`You accept the ${fmtValue("warnings", d.warnings)} warning(s) of this validation run. With 0 errors the batch moves to VALIDATED and can be pushed.`}
        variant="warning"
        confirmText="Acknowledge"
        isLoading={ack.isPending}
        onConfirm={() => ack.mutate({ batchId: batch.batchId, body: { warningSetHash: hash } }, { onSettled: () => setOpen(false) })}
      />
    </>
  )
}

function ValidateSection({ batch, d }: { batch: ErpBatch; d: Obj }) {
  const [open, setOpen] = useState(false)
  const issues = Array.isArray(d.issues) ? d.issues.map(String) : []
  const groups = new Map<string, number>()
  for (const i of issues) {
    const code = i.match(/^\[?([A-Za-z]-?\d+\w*)/)?.[1] ?? "Other"
    groups.set(code, (groups.get(code) ?? 0) + 1)
  }
  return (
    <Section title="Validation" runAt={d.run_at} status={d.batch_status}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Rows" value={fmtValue("rows", d.rows)} />
        <Kpi label="Errors" value={fmtValue("errors", d.errors)} tone={num(d.errors) > 0 ? "bad" : undefined} />
        <Kpi label="Infos" value={fmtValue("infos", d.infos)} />
        <Kpi label="Acknowledged" value={fmtValue("acked", d.acked)} />
      </div>
      <AckWarnings batch={batch} d={d} />
      {issues.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {[...groups].map(([code, n]) => (
              <Badge key={code} variant="outline">
                {code}: {n}
              </Badge>
            ))}
            <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {open ? "Hide" : "Show"} {issues.length} issue(s)
            </Button>
          </div>
          {open && (
            <ul className="max-h-64 space-y-1 overflow-y-auto rounded-md bg-muted p-2 font-mono text-xs">
              {issues.map((i, idx) => (
                <li key={idx}>{i}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Section>
  )
}

export function OverviewTab({ batch }: { batch: ErpBatch }) {
  const { hasPermission } = usePermission()
  const exportSample = useExportErpManualSample()
  const summary = parseSummary(batch.summaryJson)
  const entries = Object.entries(summary)
  return (
    <div className="space-y-4">
      {batch.failedReason && <p className="text-sm text-destructive">Failed: {batch.failedReason}</p>}
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">No summary yet.</p>
      ) : (
        <div className="space-y-3">
          {entries.map(([k, v]) => {
            if (k === "coverage" && isObj(v)) return <CoverageSection key={k} d={v} />
            if (k === "derive" && isObj(v)) return <DeriveSection key={k} d={v} />
            if (k === "validate" && isObj(v)) return <ValidateSection key={k} batch={batch} d={v} />
            return (
              <Section key={k} title={humanize(k)} runAt={isObj(v) ? v.run_at : undefined}>
                {isObj(v) ? <KeyValues data={v} /> : <KeyValues data={{ [k]: v }} />}
              </Section>
            )
          })}
        </div>
      )}
      {hasPermission("finance.cost.erpintegration.export") && (
        <div className="space-y-1">
          <Button size="sm" variant="outline" disabled={exportSample.isPending} onClick={() => exportSample.mutate(batch.batchId)}>
            Export manual sample (xlsx)
          </Button>
          <p className="text-xs text-muted-foreground">≥30 stratified combos for Finance&apos;s hand calculation; pass = 5-dp match</p>
        </div>
      )}
      <ErpCurrencySanityCard period={batch.period} />
    </div>
  )
}
