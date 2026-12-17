"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useSaveLabResults, type LabVariantInput } from "@/hooks/finance/use-tqm-sample-lab"
import { TqmSampleLabResult, validateLabVariants, type TqmSampleLabTrial } from "@/types/finance/tqm-sample-lab"
import { toast } from "sonner"

type Row = LabVariantInput
const UNSET = String(TqmSampleLabResult.TQM_SAMPLE_LAB_RESULT_UNSPECIFIED)
// max = proto max_len of each field (tqm_sample_lab.proto, TqmSampleLabVariantInput).
const TEXT_COLS: { key: keyof Row; label: string; w: string; max: number }[] = [
  { key: "devNo", label: "Dev No *", w: "w-28", max: 30 },
  { key: "devName", label: "Dev name", w: "w-36", max: 200 },
  { key: "shadeCode", label: "Shade code", w: "w-28", max: 60 },
  { key: "shadeName", label: "Shade name", w: "w-36", max: 300 },
  { key: "dosingRange", label: "Dosing range", w: "w-28", max: 100 },
  { key: "mbLdr", label: "MB LDR", w: "w-24", max: 100 },
  { key: "trNo", label: "TR No", w: "w-24", max: 60 },
  { key: "notes", label: "Catatan", w: "w-40", max: 500 },
]
const blank = (): Row => ({ variantId: 0, devNo: "", devName: "", shadeCode: "", shadeName: "", dosingRange: "", mbLdr: "", trNo: "", result: 0, notes: "" })

/** Edits the variants of an ACCEPTED trial. Saving replaces the whole list; shade stays text (TQ-05). */
export function LabResultsEditor({ trial, onDirtyChange }: { trial: TqmSampleLabTrial; onDirtyChange?: (dirty: boolean) => void }) {
  const save = useSaveLabResults()
  const [rows, setRows] = useState<Row[]>(() => trial.variants.map((v) => ({ ...v })))
  // Saved baseline: dirty = rows differ from the last saved (or initial) variants.
  const [baseline, setBaseline] = useState<Row[]>(() => trial.variants.map((v) => ({ ...v })))
  const dirty = JSON.stringify(rows) !== JSON.stringify(baseline)
  // The callback may be an inline closure: keep it in a ref so the effects only fire when `dirty` changes / on unmount.
  const cb = useRef(onDirtyChange)
  useEffect(() => { cb.current = onDirtyChange })
  useEffect(() => { cb.current?.(dirty) }, [dirty])
  useEffect(() => () => cb.current?.(false), [])
  const patch = (i: number, p: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)))

  const onSave = () => {
    const err = validateLabVariants(rows)
    if (err) { toast.error(err); return }
    save.mutate(
      { trialId: trial.trialId, variants: rows.map((r) => ({ ...r, devNo: r.devNo.trim() })) },
      // Adopt the saved variants (with their new ids): a later save must send those ids, not 0, or the backend
      // recreates the variants and detaches their attachments.
      { onSuccess: (t) => { if (t) { const saved = t.variants.map((v) => ({ ...v })); setRows(saved); setBaseline(saved.map((v) => ({ ...v }))) } } }
    )
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              {TEXT_COLS.slice(0, 7).map((c) => <th key={c.key} className="px-1 pb-1 font-normal">{c.label}</th>)}
              <th className="px-1 pb-1 font-normal">Hasil</th>
              <th className="px-1 pb-1 font-normal">{TEXT_COLS[7].label}</th>
              <th className="w-10"><span className="sr-only">Hapus</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {TEXT_COLS.slice(0, 7).map((c) => (
                  <td key={c.key} className="px-1 py-1">
                    <Input className={c.w} aria-label={`${c.label} baris ${i + 1}`} value={String(r[c.key])} maxLength={c.max}
                      onChange={(e) => patch(i, { [c.key]: e.target.value } as Partial<Row>)} />
                  </td>
                ))}
                <td className="px-1 py-1">
                  <Select value={String(r.result)} onValueChange={(v) => patch(i, { result: Number(v) })}>
                    <SelectTrigger className="w-28" aria-label={`Hasil baris ${i + 1}`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={UNSET}>-</SelectItem>
                      <SelectItem value={String(TqmSampleLabResult.TQM_SAMPLE_LAB_RESULT_OK)}>OK</SelectItem>
                      <SelectItem value={String(TqmSampleLabResult.TQM_SAMPLE_LAB_RESULT_NOT_OK)}>Not OK</SelectItem>
                    </SelectContent>
                  </Select>
                </td>
                <td className="px-1 py-1">
                  <Input className={TEXT_COLS[7].w} aria-label={`Catatan baris ${i + 1}`} value={r.notes} maxLength={TEXT_COLS[7].max}
                    onChange={(e) => patch(i, { notes: e.target.value })} />
                </td>
                <td className="px-1 py-1">
                  <Button type="button" variant="ghost" size="icon" aria-label={`Hapus baris ${i + 1}`} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setRows((rs) => [...rs, blank()])}><Plus className="mr-1 h-4 w-4" />Tambah varian</Button>
        <Button type="button" size="sm" disabled={save.isPending} onClick={onSave}>
          {save.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Simpan hasil
        </Button>
      </div>
    </div>
  )
}
