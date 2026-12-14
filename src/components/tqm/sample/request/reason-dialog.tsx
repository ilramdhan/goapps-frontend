"use client"

import { useState } from "react"

import { FormDialog } from "@/components/shared"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

/** Collects a reason (required) or an optional note, then calls onConfirm. */
export function ReasonDialog({ open, onOpenChange, title, description, label, required, isLoading, submitText, onConfirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; label: string
  required?: boolean; isLoading?: boolean; submitText: string; onConfirm: (reason: string) => void
}) {
  const [text, setText] = useState("")
  const [tried, setTried] = useState(false)
  const trimmed = text.trim()
  const showError = !!required && tried && !trimmed
  return (
    <FormDialog open={open} onOpenChange={(o) => { if (!o) { setText(""); setTried(false) } onOpenChange(o) }} title={title} description={description}
      isLoading={isLoading} submitText={submitText} onSubmit={() => { setTried(true); if (!required || trimmed) onConfirm(trimmed) }}>
      <div className="space-y-2">
        <Label htmlFor="reason-text">{label}{required && <span className="text-destructive" aria-hidden="true"> *</span>}</Label>
        <Textarea id="reason-text" value={text} maxLength={2000} aria-required={required} aria-invalid={showError}
          aria-describedby={showError ? "reason-text-error" : undefined} onChange={(e) => setText(e.target.value)} />
        {showError && <p id="reason-text-error" role="alert" className="text-sm text-destructive">{label} is required.</p>}
      </div>
    </FormDialog>
  )
}
