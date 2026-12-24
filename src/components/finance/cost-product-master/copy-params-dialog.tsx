"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"

import { ProductMasterCombobox } from "@/components/finance/comboboxes/product-master-combobox"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { useCopyProductParams } from "@/hooks/finance/use-copy-product-params"

interface Props {
  productSysId: number
  onOpenChange: (open: boolean) => void
}

/** Mount only while open, so the picked source resets on every opening. */
export function CopyParamsDialog({ productSysId, onOpenChange }: Props) {
  const [sourceId, setSourceId] = useState<number>()
  const mutation = useCopyProductParams()
  const canConfirm = !!sourceId && sourceId !== productSysId && !mutation.isPending

  async function onConfirm() {
    if (!sourceId) return
    try {
      await mutation.mutateAsync({ productSysId, sourceProductSysId: sourceId })
      onOpenChange(false)
    } catch {
      /* toast in hook */
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Copy parameters from another product</DialogTitle>
          <DialogDescription>
            Values already on this product are overwritten for parameters the source also has. The Item Code,
            its links, and the item and shade names are never copied. MB parameters are not copied when the shades differ.
          </DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-2">
          <Label>Source product</Label>
          <ProductMasterCombobox
            value={sourceId}
            onChange={(id) => setSourceId(id)}
            excludeSysId={productSysId}
            placeholder="Select source product…"
            className="min-w-0 overflow-hidden"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={!canConfirm}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Copy parameters
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
