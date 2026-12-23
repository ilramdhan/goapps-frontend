"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ArrowLeft, Download, Loader2, Lock, Package, Pencil } from "lucide-react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader } from "@/components/common/page-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useCostProductMaster } from "@/hooks/finance/use-cost-product-master"
import { PERMISSIONS } from "@/lib/rbac/permissions"
import { usePermissionContext } from "@/providers/permission-provider"
import { CalculateButton } from "@/components/finance/calc-jobs/calculate-button"
import { ProductParametersTab } from "@/components/finance/cost-product-master/parameters-tab"
import { ProductRoutingTab } from "@/components/finance/cost-product-master/routing-tab"
import { ProductAuditTab } from "@/components/finance/cost-product-master/audit-tab"
import { ProductRmUsageTab } from "@/components/finance/cost-product-master/product-rm-usage-tab"
import { RmDenierOverrideTab } from "@/components/finance/cost-product-master/rm-denier-override-tab"
import { CostHistoryTab } from "@/components/finance/cost-results/cost-history-tab"
import { ProductTypeName } from "@/components/common/product-type-name"
import { ProductMasterFormDialog } from "@/components/finance/cost-product-master/product-master-form-dialog"
import { UnlockProductMasterDialog } from "@/components/finance/cost-product-master/unlock-dialog"
import { MbRecipeLinkCard } from "@/components/finance/cost-product-master/mb-recipe-link-card"
import { MbSpinLinkCard } from "@/components/finance/cost-product-master/mb-spin-link-card"
import { exportBulkProductRouting } from "@/services/finance/cost-import-api"
import type { CostProductMaster } from "@/types/finance/cost-product-master"

const TAB_VALUES = ["parameters", "denier-rm", "used-as-rm", "routing", "cost-history", "audit"] as const

interface Props {
  productSysId: number
  /** Deep-link tab (`?tab=`); unknown values fall back to Parameters. */
  initialTab?: string
  /** Deep-link RM row for the Denier RM tab (`?rm=PRODUCT:<id>|GROUP:<code>`). */
  highlightRm?: string
}

export default function ProductMasterDetailClient({ productSysId, initialTab, highlightRm }: Props) {
  const defaultTab = (TAB_VALUES as readonly string[]).includes(initialTab ?? "") ? (initialTab as string) : "parameters"
  const { data: product, isLoading } = useCostProductMaster(productSysId)
  const router = useRouter()
  const [exporting, setExporting] = useState(false)
  const [unlockOpen, setUnlockOpen] = useState(false)
  const { hasPermission } = usePermissionContext()
  const canUnlock = hasPermission("finance.product.route.update")
  const canEdit = hasPermission(PERMISSIONS.Products.masterUpdate)
  const [editOpen, setEditOpen] = useState(false)
  const queryClient = useQueryClient()

  // The sticky page header's height varies (title wraps, buttons wrap on mobile),
  // so the tab bar below it offsets by the MEASURED height via --pm-header-h
  // instead of a magic number.
  const rootRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  // Slot inside the sticky tab bar where the Parameters tab portals its toolbar.
  const [toolbarSlot, setToolbarSlot] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const root = rootRef.current
    const header = headerRef.current
    if (!root || !header) return
    const apply = () => root.style.setProperty("--pm-header-h", `${header.offsetHeight}px`)
    apply()
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(apply)
    ro.observe(header)
    return () => ro.disconnect()
  }, [])

  async function handleExport() {
    setExporting(true)
    try {
      const result = await exportBulkProductRouting({ productSysIds: [productSysId] })
      toast.success(`Export dijadwalkan — Job #${result.jobId}`, {
        description: "Termasuk semua intermediate product yang berkaitan.",
        action: {
          label: "Lihat job",
          onClick: () => router.push("/finance/import-jobs"),
        },
      })
    } catch {
      toast.error("Export gagal, coba lagi.")
    } finally {
      setExporting(false)
    }
  }

  return (
    <div ref={rootRef} className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/finance/product-master">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to product list
        </Link>
      </Button>

      <div
        ref={headerRef}
        data-testid="product-master-sticky-header"
        className="sticky top-16 group-has-data-[collapsible=icon]/sidebar-wrapper:top-12 z-20 -mx-6 px-6 py-3 bg-background/95 backdrop-blur border-b flex flex-wrap items-start justify-between gap-3"
      >
        <PageHeader
          title={
            isLoading
              ? "Loading…"
              : product
                ? `${product.productCode} — ${product.productName}`
                : "Product not found"
          }
          subtitle={product ? buildProductSubtitle(product) : undefined}
        />
        <div className="flex flex-wrap gap-2">
          {product && <CalculateButton productSysId={productSysId} label="Calculate cost" />}
          {product && canEdit && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
              disabled={!product.isActive}
              aria-label="Edit product"
            >
              <Pencil className="mr-2 h-4 w-4" />
              Edit Product
            </Button>
          )}
          {product && (
            <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting}>
              {exporting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              {exporting ? "Memproses…" : "Export product + routing"}
            </Button>
          )}
        </div>
      </div>

      {product && product.isLocked && (
        <Alert variant="destructive">
          <Lock className="h-4 w-4" />
          <AlertTitle>Product locked</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Route and parameters are locked while an MB recipe is linked. Unlock temporarily to make manual
              edits.
            </span>
            {canUnlock && (
              <Button size="sm" variant="outline" onClick={() => setUnlockOpen(true)}>
                Unlock (24h)
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {product && (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Package className="h-4 w-4" />
              Identity
              {!product.isActive && <Badge variant="secondary">Inactive</Badge>}
              {product.isLocked && (
                <Badge variant="outline" className="gap-1">
                  <Lock className="h-3 w-3" /> Locked
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <Field label="Code" value={product.productCode} mono />
            <Field label="Name" value={product.productName} />
            <Field label="Item Code" value={product.itemCode || "—"} mono />
            <div>
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Type</div>
              <div className="text-sm">
                {product.productTypeName || product.productTypeCode ? (
                  `${product.productTypeCode || ""} ${product.productTypeName ? `— ${product.productTypeName}` : ""}`
                ) : (
                  <ProductTypeName id={product.productTypeId} />
                )}
              </div>
            </div>
            <Field label="Shade" value={product.shadeCode || "—"} />
            <Field label="Shade Name" value={product.shadeName || "—"} />
            <Field label="Grade" value={product.gradeCode || "—"} />
            <Field label="Oracle Sys ID" value={product.flex02 || "—"} mono />
            <Field label="ERP Compound Key" value={product.flex01 || "—"} mono />
            <div>
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Mode Rasio RM</div>
              <div className="text-sm flex items-center gap-2">
                <span>{product.effectiveRmRatioMode || product.rmRatioModeOverride || "—"}</span>
                <Badge variant="outline" className="text-[10px]">
                  {product.rmRatioModeOverride ? "khusus product" : "ikut tipe"}
                </Badge>
              </div>
            </div>
            <Field
              label="Min Fixed Cost Threshold (/kg)"
              value={product.fixcostMinThreshold == null ? "Auto" : String(Number(product.fixcostMinThreshold.toFixed(6)))}
            />
            {product.description && (
              <div className="col-span-full">
                <Field label="Description" value={product.description} />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ⭐ DIPERBARUI 2026-08-26 (R16) — MB Recipe / MB Spin linkage. Renders nothing (no
          empty card) for products whose source is not "MB_RECIPE"; see mb-recipe-link-card.tsx
          for the honest handling of the "recipe not yet validated" ambiguous case. */}
      {product && <MbRecipeLinkCard productSysId={product.productSysId} source={product.source} />}
      {product && <MbSpinLinkCard productSysId={product.productSysId} />}

      <Tabs defaultValue={defaultTab}>
        {/* Sticky under the page header (z-20): tabs + Parameters toolbar stay visible.
            Opaque bg + z-10 keeps it above content but below header/dialogs/popovers. */}
        <div
          data-testid="product-master-sticky-tabbar"
          className="sticky top-[calc(4rem+var(--pm-header-h,0px))] group-has-data-[collapsible=icon]/sidebar-wrapper:top-[calc(3rem+var(--pm-header-h,0px))] z-10 -mx-6 px-6 py-2 bg-background border-b space-y-2"
        >
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="parameters">Parameters</TabsTrigger>
            <TabsTrigger value="denier-rm">Denier RM</TabsTrigger>
            <TabsTrigger value="used-as-rm">Used as RM</TabsTrigger>
            <TabsTrigger value="routing">Routing</TabsTrigger>
            <TabsTrigger value="cost-history">Cost history</TabsTrigger>
            <TabsTrigger value="audit">Audit</TabsTrigger>
          </TabsList>
          <div ref={setToolbarSlot} data-testid="product-master-toolbar-slot" className="empty:hidden" />
        </div>
        <TabsContent value="parameters" className="mt-4">
          <ProductParametersTab productSysId={productSysId} isLocked={!!product?.isLocked} toolbarSlot={toolbarSlot} />
        </TabsContent>
        <TabsContent value="denier-rm" className="mt-4">
          <RmDenierOverrideTab productSysId={productSysId} highlightRm={highlightRm} />
        </TabsContent>
        <TabsContent value="used-as-rm" className="mt-4">
          <ProductRmUsageTab productSysId={productSysId} />
        </TabsContent>
        <TabsContent value="routing" className="mt-4">
          <ProductRoutingTab productSysId={productSysId} />
        </TabsContent>
        <TabsContent value="cost-history" className="mt-4">
          <CostHistoryTab productSysId={productSysId} />
        </TabsContent>
        <TabsContent value="audit" className="mt-4">
          <ProductAuditTab productSysId={productSysId} />
        </TabsContent>
      </Tabs>

      {/* Same dialog as the list page. The update mutation already invalidates all
          cost-product-master queries (detail + list + counts) and toasts; additionally refresh the
          params queries (shade/colour-derived data). The Parameters tab keeps unsaved edits in its
          own state, so a refetch never discards them. */}
      <ProductMasterFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        product={product ?? null}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ["finance", "cost-product-parameter"] })
        }}
      />
      <UnlockProductMasterDialog open={unlockOpen} onOpenChange={setUnlockOpen} product={product ?? null} />
    </div>
  )
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={mono ? "font-mono text-sm" : "text-sm"}>{value}</div>
    </div>
  )
}

/**
 * Builds the header subtitle from non-empty parts only, so a missing shade or
 * grade never leaves a dangling separator (e.g. "· — / AX"). Shade renders as
 * "code — name" when both are present, or just whichever one is present.
 */
function buildProductSubtitle(product: CostProductMaster): string {
  const parts: string[] = []

  const typeLabel = product.productTypeName || product.productTypeCode
  if (typeLabel) parts.push(typeLabel)

  const shadeLabel =
    product.shadeCode && product.shadeName
      ? `${product.shadeCode} — ${product.shadeName}`
      : product.shadeCode || product.shadeName
  if (shadeLabel) parts.push(shadeLabel)

  if (product.gradeCode) parts.push(product.gradeCode)

  return parts.join(" · ")
}
