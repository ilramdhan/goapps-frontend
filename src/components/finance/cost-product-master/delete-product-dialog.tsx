"use client"

import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { useDeleteCostProductMaster } from "@/hooks/finance/use-cost-product-master"
import type { CostProductMaster } from "@/types/finance/cost-product-master"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: CostProductMaster | null
  onDeleted: (productSysId: number) => void
}

export function DeleteProductMasterDialog({ open, onOpenChange, product, onDeleted }: Props) {
  const mutation = useDeleteCostProductMaster()

  if (!product) return null

  async function onConfirm() {
    if (!product) return
    try {
      await mutation.mutateAsync(product.productSysId)
      onDeleted(product.productSysId)
      onOpenChange(false)
    } catch {
      /* toast in hook */
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete product permanently?</DialogTitle>
          <DialogDescription>
            <span className="font-mono">{product.productCode}</span> — {product.productName}
            <br />
            Shade: {product.shadeCode || "—"}
            {product.shadeName ? ` — ${product.shadeName}` : ""}
            <br />
            This deletes the product with its parameters and route, and cannot be undone. Products already costed
            or used by another product cannot be deleted; use Deactivate instead.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete permanently
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
