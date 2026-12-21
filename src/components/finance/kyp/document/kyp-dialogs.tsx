"use client"

// Create-KYP and duplicate-KYP dialogs. A new KYP starts as an empty DRAFT rev 0; the editor fills the rest.

import { useState } from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { FormDialog } from "@/components/shared"
import { useCreateKyp, useDuplicateKyp } from "@/hooks/finance/use-kyp"
import { emptyKypHeader, KYP_MAX_DUPLICATE_NOTE_LEN, KYP_MAX_NAME_LEN } from "@/types/finance/kyp"

function nameError(name: string): string | null {
  const n = name.trim()
  if (!n) return "Name is required"
  if ([...n].length > KYP_MAX_NAME_LEN) return `Name must be at most ${KYP_MAX_NAME_LEN} characters`
  return null
}

export function CreateKypDialog({ open, onOpenChange, onCreated }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (kypId: number) => void
}) {
  const createM = useCreateKyp()
  const [name, setName] = useState("")
  const [desc, setDesc] = useState("")
  const [touched, setTouched] = useState(false)
  // Reset when the dialog opens (state adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName("")
      setDesc("")
      setTouched(false)
    }
  }
  const err = nameError(name)

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title="New KYP" description="A new KYP starts as DRAFT revision 0."
      isLoading={createM.isPending} submitText="Create"
      onSubmit={async () => {
        setTouched(true)
        if (err) return
        try {
          const r = await createM.mutateAsync({ name: name.trim(), header: { ...emptyKypHeader(), productDescription: desc.trim() } })
          if (r.data) onCreated(r.data.kypId)
        } catch {
          // toast in hook
        }
      }}>
      <div className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="kyp-new-name">Product name <span className="text-destructive">*</span></Label>
          <Input id="kyp-new-name" value={name} maxLength={KYP_MAX_NAME_LEN} placeholder="e.g. HELIOS-2" onChange={(e) => setName(e.target.value)} />
          {touched && err && <p role="alert" className="text-xs text-destructive">{err}</p>}
        </div>
        <div className="space-y-1">
          <Label htmlFor="kyp-new-desc">Product description</Label>
          <Input id="kyp-new-desc" value={desc} maxLength={200} placeholder="e.g. TTM 5400 HELIOS-2" onChange={(e) => setDesc(e.target.value)} />
        </div>
      </div>
    </FormDialog>
  )
}

export function DuplicateKypDialog({ open, onOpenChange, source, onDuplicated }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  source: { kypId: number; name: string; revNo?: number } | null
  onDuplicated: (kypId: number) => void
}) {
  const dupM = useDuplicateKyp()
  const [name, setName] = useState("")
  const [note, setNote] = useState("")
  const [touched, setTouched] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName("")
      setNote(source ? `Duplicated from ${source.name}${source.revNo !== undefined ? ` rev ${source.revNo}` : ""}` : "")
      setTouched(false)
    }
  }
  const err = nameError(name)

  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title="Duplicate as new KYP"
      description={source ? `Copies ${source.name}${source.revNo !== undefined ? ` rev ${source.revNo}` : " (latest released revision)"} into a new KYP as DRAFT rev 0.` : ""}
      isLoading={dupM.isPending} submitText="Duplicate"
      onSubmit={async () => {
        setTouched(true)
        if (err || !source) return
        try {
          const r = await dupM.mutateAsync({ kypId: source.kypId, newName: name.trim(), note: note.trim(), sourceRevNo: source.revNo })
          if (r.data) onDuplicated(r.data.kypId)
        } catch {
          // toast in hook
        }
      }}>
      <div className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="kyp-dup-name">New product name <span className="text-destructive">*</span></Label>
          <Input id="kyp-dup-name" value={name} maxLength={KYP_MAX_NAME_LEN} placeholder="e.g. HELIOS-3" onChange={(e) => setName(e.target.value)} />
          {touched && err && <p role="alert" className="text-xs text-destructive">{err}</p>}
        </div>
        <div className="space-y-1">
          <Label htmlFor="kyp-dup-note">Origin note</Label>
          <Textarea id="kyp-dup-note" rows={2} value={note} maxLength={KYP_MAX_DUPLICATE_NOTE_LEN} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
    </FormDialog>
  )
}
