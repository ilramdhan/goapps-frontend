"use client"

import { useState } from "react"

import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useErpStdCost } from "@/hooks/finance/use-erp-integration"

import { ErpPager, useErpPaging } from "../erp-pager"

const ALL = "__all__"
const STATUSES = ["OK", "NO_AX", "NO_RULE", "NO_FG_TYPE", "NO_GRADE_GROUP", "NO_SELL_PRICE", "INVALID"]
const SOURCES = ["GOAPPS_AX", "GOAPPS_DERIVED", "GOAPPS_MB"]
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

export function StdCostTab({ batchId }: { batchId: number }) {
  const [status, setStatus] = useState("")
  const [source, setSource] = useState("")
  const [basis, setBasis] = useState("")
  const paging = useErpPaging()
  const params: Record<string, string | number> = { ...paging.params }
  if (status) params.status = status
  if (source) params.source = source
  if (basis) params.basis = basis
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
        <FilterSelect label="Status" value={status} options={STATUSES} onChange={pick(setStatus)} />
        <FilterSelect label="Source" value={source} options={SOURCES} onChange={pick(setSource)} />
        <FilterSelect label="Basis" value={basis} options={BASES} onChange={pick(setBasis)} />
      </div>
      {!showOracle && rows.length > 0 && (
        <p className="text-xs text-muted-foreground">Oracle/Diff are filled after push + recon; SHADOW batches never push.</p>
      )}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ERP item</TableHead>
              <TableHead>Basis</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Derive</TableHead>
              <TableHead>Recon</TableHead>
              <TableHead className="text-right">Std cost</TableHead>
              {showOracle && <TableHead className="text-right">Oracle</TableHead>}
              {showOracle && <TableHead className="text-right">Diff</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-mono text-xs">{r.erpItemCode}</TableCell>
                <TableCell className="text-xs">{r.basis}</TableCell>
                <TableCell className="text-xs">{r.source}</TableCell>
                <TableCell className="text-xs">{r.deriveStatus}</TableCell>
                <TableCell className="text-xs">{r.reconStatus}</TableCell>
                <TableCell className="text-right font-mono text-xs">{r.stdCost}</TableCell>
                {showOracle && <TableCell className="text-right font-mono text-xs">{r.oracleStdCost}</TableCell>}
                {showOracle && <TableCell className="text-right font-mono text-xs">{r.diff}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <ErpPager paging={paging} pagination={data?.pagination} />
    </div>
  )
}
