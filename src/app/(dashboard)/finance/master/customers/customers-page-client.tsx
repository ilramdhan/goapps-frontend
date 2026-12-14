"use client"

import { useState, Suspense } from "react"
import { Plus, RefreshCw, Loader2, Pencil, PowerOff } from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader } from "@/components/common/page-header"
import { DebouncedSearchInput, StatusBadge } from "@/components/common"
import { DataTable, DataTablePagination, ConfirmDialog, FormDialog, type ColumnDef, type RowAction } from "@/components/shared"
import { usePermissionContext } from "@/providers/permission-provider"
import {
  useCustomers,
  useCreateCustomer,
  useUpdateCustomer,
  useDeactivateCustomer,
  useSyncCustomers,
} from "@/hooks/finance/use-customer"
import { useUrlState } from "@/lib/hooks"
import {
  ActiveFilter,
  ACTIVE_FILTER_OPTIONS,
  SOURCE_FILTER_OPTIONS,
  type FinanceCustomer,
  type ListCustomersParams,
} from "@/types/finance/customer"

const defaultFilters: ListCustomersParams = {
  page: 1,
  pageSize: 10,
  search: "",
  activeFilter: ActiveFilter.ACTIVE_FILTER_UNSPECIFIED,
  sourceFilter: "",
  sortBy: "code",
  sortOrder: "asc",
}

const emptyForm = { customerCode: "", customerName: "", customerShortName: "", customerTaxNo: "", customerParentCode: "", isActive: true }

function CustomersPageContent() {
  const { hasPermission } = usePermissionContext()
  const canCreate = hasPermission("finance.master.customer.create")
  const canUpdate = hasPermission("finance.master.customer.update")
  const canDelete = hasPermission("finance.master.customer.delete")
  const canSync = hasPermission("finance.master.customer.sync")

  const [filters, setFilters] = useUrlState<ListCustomersParams>({ defaultValues: defaultFilters })
  const [editing, setEditing] = useState<FinanceCustomer | "new" | null>(null)
  const [deactivating, setDeactivating] = useState<FinanceCustomer | null>(null)
  const [form, setForm] = useState(emptyForm)

  const { data, isLoading, isError, error } = useCustomers(filters)
  const createM = useCreateCustomer()
  const updateM = useUpdateCustomer()
  const deactivateM = useDeactivateCustomer()
  const syncM = useSyncCustomers()

  const open = (row: FinanceCustomer | "new") => {
    setForm(
      row === "new"
        ? emptyForm
        : {
            customerCode: row.customerCode,
            customerName: row.customerName,
            customerShortName: row.customerShortName,
            customerTaxNo: row.customerTaxNo,
            customerParentCode: row.customerParentCode,
            isActive: row.isActive,
          }
    )
    setEditing(row)
  }

  const submit = async () => {
    try {
      if (editing === "new") {
        await createM.mutateAsync({
          customerCode: form.customerCode.trim().toUpperCase(),
          customerName: form.customerName.trim(),
          customerShortName: form.customerShortName.trim(),
          customerTaxNo: form.customerTaxNo.trim(),
          customerParentCode: form.customerParentCode.trim().toUpperCase(),
        })
      } else if (editing) {
        await updateM.mutateAsync({
          id: String(editing.customerId),
          data: {
            customerId: editing.customerId,
            customerName: form.customerName.trim(),
            customerShortName: form.customerShortName.trim(),
            customerTaxNo: form.customerTaxNo.trim(),
            customerParentCode: form.customerParentCode.trim().toUpperCase(),
            isActive: form.isActive,
          },
        })
      }
      setEditing(null)
    } catch {
      // toast handled in hook
    }
  }

  const columns: ColumnDef<FinanceCustomer>[] = [
    { id: "customerCode", header: "Code", width: "w-[130px]", cell: (r) => <span className="font-mono font-medium">{r.customerCode}</span> },
    { id: "customerName", header: "Name", accessorKey: "customerName" },
    { id: "customerShortName", header: "Short Name", width: "w-[140px]", hideOnMobile: true, cell: (r) => r.customerShortName || <span className="text-muted-foreground">-</span> },
    { id: "customerSource", header: "Source", width: "w-[110px]", cell: (r) => <StatusBadge status={r.customerSource} type="generic" size="sm" /> },
    { id: "isActive", header: "Status", width: "w-[100px]", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" /> },
    { id: "syncedAt", header: "Last Synced", width: "w-[160px]", hideOnMobile: true, cell: (r) => (r.syncedAt ? new Date(r.syncedAt).toLocaleString() : <span className="text-muted-foreground">-</span>) },
  ]

  const actions: RowAction<FinanceCustomer>[] = []
  if (canUpdate) actions.push({ id: "edit", label: "Edit", icon: <Pencil className="h-4 w-4" />, onClick: open })
  if (canDelete) actions.push({ id: "deactivate", label: "Deactivate", icon: <PowerOff className="h-4 w-4" />, variant: "destructive", onClick: setDeactivating, disabled: (r) => !r.isActive })

  const totalItems = Number(data?.pagination?.totalItems ?? 0)
  const isPending = createM.isPending || updateM.isPending

  return (
    <div className="space-y-6">
      <PageHeader title="Customer" subtitle="Customer master synced from Oracle, plus manually-authored entries">
        {canSync && (
          <Button variant="outline" onClick={() => syncM.mutate()} disabled={syncM.isPending}>
            {syncM.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Sync from Oracle
          </Button>
        )}
        {canCreate && (
          <Button onClick={() => open("new")}>
            <Plus className="mr-2 h-4 w-4" /> Add Customer
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Customer List</CardTitle>
          <CardDescription>{isLoading ? "Loading..." : `${totalItems} total customers`}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <DebouncedSearchInput
              value={filters.search || ""}
              onValueChange={(search) => setFilters((p) => ({ ...p, search, page: 1 }))}
              placeholder="Search by code, name, or short name..."
              debounceMs={300}
              containerClassName="flex-1 sm:max-w-sm"
            />
            <Select value={String(filters.activeFilter ?? 0)} onValueChange={(v) => setFilters((p) => ({ ...p, activeFilter: Number(v) as ActiveFilter, page: 1 }))}>
              <SelectTrigger className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                {ACTIVE_FILTER_OPTIONS.map((o) => <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.sourceFilter || "all"} onValueChange={(v) => setFilters((p) => ({ ...p, sourceFilter: v === "all" ? "" : v, page: 1 }))}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="Source" /></SelectTrigger>
              <SelectContent>
                {SOURCE_FILTER_OPTIONS.map((o) => <SelectItem key={o.value || "all"} value={o.value || "all"}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {isError && (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
              {error instanceof Error ? error.message : "Failed to load customers"}
            </div>
          )}

          <DataTable tableId="finance-customers" data={data?.data ?? []} columns={columns} keyField="customerId" actions={actions} isLoading={isLoading} emptyMessage="No customers found" emptyDescription="Try adjusting your filters, or sync from Oracle." />

          {totalItems > 0 && (
            <DataTablePagination
              currentPage={data?.pagination?.currentPage ?? 1}
              pageSize={data?.pagination?.pageSize ?? 10}
              totalItems={totalItems}
              totalPages={data?.pagination?.totalPages ?? 0}
              onPageChange={(page) => setFilters((p) => ({ ...p, page }))}
              onPageSizeChange={(pageSize) => setFilters((p) => ({ ...p, pageSize, page: 1 }))}
            />
          )}
        </CardContent>
      </Card>

      <FormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Add Customer" : "Edit Customer"}
        description={editing === "new" ? "Creates a hand-authored (MANUAL) customer; Oracle sync never overwrites it." : "The code is immutable."}
        isLoading={isPending}
        submitText={editing === "new" ? "Create" : "Update"}
        onSubmit={submit}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cu-code">Code</Label>
            <Input id="cu-code" value={form.customerCode} disabled={editing !== "new"} required onChange={(e) => setForm({ ...form, customerCode: e.target.value.toUpperCase() })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cu-name">Name</Label>
            <Input id="cu-name" value={form.customerName} required onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cu-short">Short Name</Label>
            <Input id="cu-short" value={form.customerShortName} onChange={(e) => setForm({ ...form, customerShortName: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cu-tax">Tax No</Label>
            <Input id="cu-tax" value={form.customerTaxNo} onChange={(e) => setForm({ ...form, customerTaxNo: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cu-parent">Parent Code</Label>
            <Input id="cu-parent" value={form.customerParentCode} onChange={(e) => setForm({ ...form, customerParentCode: e.target.value.toUpperCase() })} />
          </div>
          {editing !== "new" && (
            <div className="flex items-center justify-between rounded-lg border p-3">
              <Label>Active</Label>
              <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
            </div>
          )}
        </div>
      </FormDialog>

      <ConfirmDialog
        open={!!deactivating}
        onOpenChange={(o) => !o && setDeactivating(null)}
        title="Deactivate Customer"
        description={deactivating ? `"${deactivating.customerName}" (${deactivating.customerCode}) will be marked inactive. The record is kept and can be reactivated via Edit.` : ""}
        variant="warning"
        isLoading={deactivateM.isPending}
        confirmText="Deactivate"
        onConfirm={() => void (deactivating && deactivateM.mutate(String(deactivating.customerId), { onSuccess: () => setDeactivating(null) }))}
      />
    </div>
  )
}

export default function CustomersPageClient() {
  return (
    <Suspense fallback={<div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
      <CustomersPageContent />
    </Suspense>
  )
}
