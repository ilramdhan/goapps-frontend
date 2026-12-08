"use client"

import { useState } from "react"
import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useDebounce } from "@/lib/hooks/use-debounce"
import type { ErpStdCostRow } from "@/types/finance/erp-integration"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useErpStdCost } from "@/hooks/finance/use-erp-integration"

import { fmtCost, fmtPct, fmtQty, stdCostSteps } from "./std-cost-calc"
import { ErpPager, useErpPaging } from "../erp-pager"

const ALL = "__all__"
const STATUSES = ["OK", "NO_AX", "NO_RULE", "NO_FG_TYPE", "NO_GRADE_GROUP", "NO_SELL_PRICE", "INVALID"]
const SOURCES = ["GOAPPS_AX", "GOAPPS_DERIVED", "GOAPPS_MB"]
const BACKTEST = ["MATCH", "DIFF", "ONLY_GOAPPS"]
const BASES = ["COST", "SPPTY", "SPBSD", "SPITY"]

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <Select value={value || ALL} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
      <SelectTrigger aria-label={label} className="h-8 w-[180px] text-xs">
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{label}: all</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const num = "text-right font-mono text-xs whitespace-nowrap"

function pctClass(v: string) {
  const a = Math.abs(Number(v))
  if (v === "" || Number.isNaN(a) || a <= 1) return ""
  return a <= 5 ? "text-amber-600" : "text-red-600"
}

function ClassBadge({ v }: { v: string }) {
  if (!v) return null
  return <Badge variant="outline" className={v === "MATCH" ? "border-green-600 text-green-700" : ""}>{v}</Badge>
}

function Kv({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 text-xs">
      <span className="text-muted-foreground">{k}</span>
      <span className="font-mono">{v || "-"}</span>
    </div>
  )
}

function DetailPanel({ row, period, onClose }: { row: ErpStdCostRow | null; period?: string; onClose: () => void }) {
  return (
    <Sheet open={!!row} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {row && (
          <>
            <SheetHeader>
              <SheetTitle>Calculation detail</SheetTitle>
              <SheetDescription>
                {row.erpItemCode} · {row.gradeCode} · {row.shadeCode}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-4 px-4 pb-6">
              <div className="space-y-1">
                <Kv k="Item" v={row.itemName} />
                <Kv k="Shade" v={row.shadeName} />
                <Kv k="Source" v={row.source} />
                <Kv k="Basis" v={row.basis} />
                <Kv k="Grade group" v={row.gradeGroup} />
                <Kv k="Prod type" v={row.prodType} />
                <Kv k="FG type" v={row.fgType} />
              </div>
              <div>
                <h4 className="mb-1 text-sm font-medium">Formula</h4>
                <div className="space-y-1 rounded-md bg-muted p-3 font-mono text-xs" data-testid="std-formula">
                  {stdCostSteps(row).map((l) => (
                    <p key={l}>{l}</p>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="mb-1 text-sm font-medium">Components</h4>
                <div className="space-y-1">
                  <Kv k="Chip item" v={row.chpItemCode} />
                  <Kv k="chpCost" v={fmtCost(row.chpCost)} />
                  <Kv k="chpConKg" v={row.chpConKg} />
                  <Kv k="axConvCost" v={fmtCost(row.axConvCost)} />
                  <Kv k="convCost" v={fmtCost(row.convCost)} />
                  <Kv k="sellingPrice" v={fmtCost(row.sellingPrice)} />
                  <Kv k="valueLoss" v={fmtCost(row.valueLoss)} />
                  <Kv k="axCost" v={fmtCost(row.axCost)} />
                  <Kv k="prodValueLoss" v={fmtCost(row.prodValueLoss)} />
                  <Kv k="Std cost" v={fmtCost(row.stdCost)} />
                </div>
              </div>
              <div>
                <h4 className="mb-1 text-sm font-medium">Legacy comparison</h4>
                <div className="space-y-1">
                  <Kv k="Legacy rate" v={fmtCost(row.legacyRate)} />
                  <Kv k="Δ (std − legacy)" v={fmtCost(row.legacyDelta)} />
                  <Kv k="Δ%" v={fmtPct(row.legacyDeltaPct)} />
                  <Kv k="Class" v={row.backtestClass} />
                  <Kv k="Qty kg" v={fmtQty(row.qtyKg)} />
                  <Kv k="Value impact (|Δ| × qty)" v={row.legacyDelta && row.qtyKg ? (Math.abs(Number(row.legacyDelta)) * Number(row.qtyKg)).toLocaleString("en-US", { maximumFractionDigits: 2 }) : ""} />
                </div>
              </div>
              {row.issues.length > 0 && (
                <div>
                  <h4 className="mb-1 text-sm font-medium">Issues</h4>
                  <ul className="list-disc pl-5 text-xs text-red-600">
                    {row.issues.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex gap-3 text-sm">
                {row.productSysId > 0 && period && (
                  <Link className="underline" href={`/finance/cost-results/${row.productSysId}/${period}/ACTUAL`}>
                    GoApps cost result
                  </Link>
                )}
                {row.productSysId > 0 && (
                  <Link className="underline" href={`/finance/product-master/${row.productSysId}`}>
                    Product master
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

export function StdCostTab({ batchId, period }: { batchId: number; period?: string }) {
  const [status, setStatus] = useState("")
  const [source, setSource] = useState("")
  const [basis, setBasis] = useState("")
  const [backtestClass, setBacktestClass] = useState("")
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<ErpStdCostRow | null>(null)
  const debounced = useDebounce(search.trim().slice(0, 64), 300)
  const paging = useErpPaging()
  const params: Record<string, string | number> = { ...paging.params }
  if (status) params.status = status
  if (source) params.source = source
  if (basis) params.basis = basis
  if (backtestClass) params.backtestClass = backtestClass
  if (debounced) params.search = debounced
  const { data } = useErpStdCost(batchId, params)
  const rows = data?.items ?? []
  const showOracle = rows.some((r) => r.oracleStdCost || r.diff)
  const pick = (set: (v: string) => void) => (v: string) => {
    set(v)
    paging.reset()
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Search item"
          placeholder="Search item code / name"
          maxLength={64}
          className="h-8 w-[220px] text-xs"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            paging.reset()
          }}
        />
        <FilterSelect label="Status" value={status} options={STATUSES} onChange={pick(setStatus)} />
        <FilterSelect label="Source" value={source} options={SOURCES} onChange={pick(setSource)} />
        <FilterSelect label="Basis" value={basis} options={BASES} onChange={pick(setBasis)} />
        <FilterSelect label="Backtest" value={backtestClass} options={BACKTEST} onChange={pick(setBacktestClass)} />
      </div>
      {!showOracle && rows.length > 0 && (
        <p className="text-xs text-muted-foreground">Oracle/Diff are filled after push + recon; SHADOW batches never push.</p>
      )}
      <Card className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead>Grade</TableHead>
              <TableHead>Shade</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Basis</TableHead>
              <TableHead className="text-right">Chip</TableHead>
              <TableHead className="text-right">Conv</TableHead>
              <TableHead className="text-right">Value loss</TableHead>
              <TableHead className="text-right">Std cost</TableHead>
              {showOracle && <TableHead className="text-right">Oracle</TableHead>}
              {showOracle && <TableHead className="text-right">Diff</TableHead>}
              <TableHead className="text-right">Legacy</TableHead>
              <TableHead className="text-right">Δ</TableHead>
              <TableHead className="text-right">Δ%</TableHead>
              <TableHead className="text-right">Qty kg</TableHead>
              <TableHead>Derive status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow
                key={r.id}
                tabIndex={0}
                className="cursor-pointer"
                onClick={() => setSelected(r)}
                onKeyDown={(e) => e.key === "Enter" && setSelected(r)}
              >
                <TableCell className="text-xs">
                  <div className="font-mono">{r.erpItemCode}</div>
                  {r.itemName && <div className="text-[11px] text-muted-foreground">{r.itemName}</div>}
                </TableCell>
                <TableCell className="text-xs">{r.gradeCode}</TableCell>
                <TableCell className="text-xs">{r.shadeCode}</TableCell>
                <TableCell className="text-xs">{r.source}</TableCell>
                <TableCell className="text-xs">{r.basis}</TableCell>
                <TableCell className={num}>{fmtCost(r.chpCost)}</TableCell>
                <TableCell className={num}>{fmtCost(r.axConvCost)}</TableCell>
                <TableCell className={num}>{fmtCost(r.valueLoss)}</TableCell>
                <TableCell className={num}>{fmtCost(r.stdCost)}</TableCell>
                {showOracle && <TableCell className={num}>{r.oracleStdCost}</TableCell>}
                {showOracle && <TableCell className={num}>{r.diff}</TableCell>}
                <TableCell className={num}>{fmtCost(r.legacyRate)}</TableCell>
                <TableCell className={num}>{fmtCost(r.legacyDelta)}</TableCell>
                <TableCell className={`${num} ${pctClass(r.legacyDeltaPct)}`}>
                  {r.backtestClass === "MATCH" ? <ClassBadge v="MATCH" /> : fmtPct(r.legacyDeltaPct)}
                </TableCell>
                <TableCell className={num}>{fmtQty(r.qtyKg)}</TableCell>
                <TableCell className="text-xs">{r.deriveStatus}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <ErpPager paging={paging} pagination={data?.pagination} />
      <DetailPanel row={selected} period={period} onClose={() => setSelected(null)} />
    </div>
  )
}
