"use client"

// Generic Excel import dialog for the TQM sample master entities (pattern: uom-import-dialog).

import { useRef, useState } from "react"
import { Loader2, Upload, Download, FileSpreadsheet } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { readFileAsBytes } from "@/lib/api"
import {
  useImportTqmSample,
  useDownloadTqmSampleTemplate,
  type TqmSampleEntityPath,
} from "@/hooks/finance/use-tqm-sample-master"
import type { DuplicateAction, TqmSampleImportResponse } from "@/types/finance/tqm-sample-master"

interface MasterImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entity: TqmSampleEntityPath
  title: string
  note?: string
}

export function MasterImportDialog({ open, onOpenChange, entity, title, note }: MasterImportDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [action, setAction] = useState<DuplicateAction>("skip")
  const [result, setResult] = useState<TqmSampleImportResponse | null>(null)
  const importM = useImportTqmSample(entity)
  const templateM = useDownloadTqmSampleTemplate(entity)
  const busy = importM.isPending || templateM.isPending

  const close = () => {
    setFile(null)
    setResult(null)
    setAction("skip")
    onOpenChange(false)
  }

  const run = async () => {
    if (!file) return
    try {
      setResult(await importM.mutateAsync({ fileContent: await readFileAsBytes(file), fileName: file.name, duplicateAction: action }))
    } catch {
      // toast handled in hook
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Import {title}</DialogTitle>
          <DialogDescription>
            {note ?? "Import from an Excel file. The import is all-or-nothing per file."} Download the template first.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <Button variant="outline" size="sm" onClick={() => templateM.mutate()} disabled={busy}>
            {templateM.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Download template
          </Button>
          <div className="space-y-2">
            <Label>Select File</Label>
            <div
              className="flex cursor-pointer flex-col items-center rounded-lg border-2 border-dashed p-6 hover:border-primary/50"
              onClick={() => fileRef.current?.click()}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null)
                  setResult(null)
                }}
              />
              {file ? (
                <span className="flex items-center gap-2 text-sm font-medium">
                  <FileSpreadsheet className="h-5 w-5 text-green-600" /> {file.name}
                </span>
              ) : (
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Upload className="h-5 w-5" /> Click to select an .xlsx file
                </span>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Duplicate Handling</Label>
            <Select value={action} onValueChange={(v) => setAction(v as DuplicateAction)} disabled={busy}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="skip">Skip - ignore duplicates</SelectItem>
                <SelectItem value="update">Update - overwrite existing</SelectItem>
                <SelectItem value="error">Error - fail on duplicate</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {result && (
            <div className="space-y-2 rounded-lg border p-3 text-sm">
              <p>
                Created {result.successCount}, updated {result.updatedCount}, skipped {result.skippedCount},{" "}
                <span className="text-destructive">failed {result.failedCount}</span>
              </p>
              {result.errors.length > 0 && (
                <ScrollArea className="h-32 rounded border p-2">
                  <ul className="space-y-1 text-destructive">
                    {result.errors.map((e, i) => (
                      <li key={i}>Row {e.rowNumber}: {e.field} - {e.message}</li>
                    ))}
                  </ul>
                </ScrollArea>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={busy}>{result ? "Close" : "Cancel"}</Button>
          {!result && (
            <Button onClick={run} disabled={!file || busy}>
              {importM.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Import
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
