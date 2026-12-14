"use client"

import { useState } from "react"
import { Pencil, PowerOff } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { StatusBadge } from "@/components/common"
import { ConfirmDialog, FormDialog, type ColumnDef, type RowAction } from "@/components/shared"
import { usePermissionContext } from "@/providers/permission-provider"
import {
  useTqmSampleSuppliersList,
  useCreateTqmSampleSupplier,
  useUpdateTqmSampleSupplier,
  useDeactivateTqmSampleSupplier,
  useExportTqmSample,
} from "@/hooks/finance/use-tqm-sample-master"
import type { TqmSampleSupplier } from "@/types/finance/tqm-sample-master"
import { MasterImportDialog } from "./master-import-dialog"
import { MasterTabShell, DEFAULT_SHELL_FILTERS, useShellFilters } from "./master-tab-shell"

export function SupplierTab() {
  const { hasPermission } = usePermissionContext()
  const [filters, setFilters] = useShellFilters({ ...DEFAULT_SHELL_FILTERS })
  const [editing, setEditing] = useState<TqmSampleSupplier | "new" | null>(null)
  const [deactivating, setDeactivating] = useState<TqmSampleSupplier | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [form, setForm] = useState({ code: "", name: "", isInternal: false, isActive: true })

  const { data, isLoading, error } = useTqmSampleSuppliersList(filters)
  const createM = useCreateTqmSampleSupplier()
  const updateM = useUpdateTqmSampleSupplier()
  const deactivateM = useDeactivateTqmSampleSupplier()
  const exportM = useExportTqmSample("suppliers")

  const open = (row: TqmSampleSupplier | "new") => {
    setForm(row === "new" ? { code: "", name: "", isInternal: false, isActive: true } : { code: row.code, name: row.name, isInternal: row.isInternal, isActive: row.isActive })
    setEditing(row)
  }

  const submit = async () => {
    try {
      if (editing === "new") {
        await createM.mutateAsync({ code: form.code.trim().toUpperCase(), name: form.name.trim(), isInternal: form.isInternal })
      } else if (editing) {
        await updateM.mutateAsync({ id: String(editing.supplierId), data: { supplierId: editing.supplierId, name: form.name.trim(), isInternal: form.isInternal, isActive: form.isActive } })
      }
      setEditing(null)
    } catch {
      // toast handled in hook
    }
  }

  const columns: ColumnDef<TqmSampleSupplier>[] = [
    { id: "code", header: "Code", width: "w-[130px]", cell: (r) => <span className="font-mono font-medium">{r.code}</span> },
    { id: "name", header: "Name", accessorKey: "name" },
    { id: "isInternal", header: "Type", width: "w-[110px]", cell: (r) => (r.isInternal ? "Internal" : "External") },
    { id: "isActive", header: "Status", width: "w-[100px]", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" /> },
  ]
  const actions: RowAction<TqmSampleSupplier>[] = []
  if (hasPermission("finance.tqmsample.supplier.update")) actions.push({ id: "edit", label: "Edit", icon: <Pencil className="h-4 w-4" />, onClick: open })
  if (hasPermission("finance.tqmsample.supplier.delete")) actions.push({ id: "deactivate", label: "Deactivate", icon: <PowerOff className="h-4 w-4" />, variant: "destructive", onClick: setDeactivating, disabled: (r) => !r.isActive })

  const canCreate = hasPermission("finance.tqmsample.supplier.create")
  return (
    <>
      <MasterTabShell
        tableId="tqm-sample-suppliers"
        keyField="supplierId"
        filters={filters}
        onFiltersChange={setFilters}
        columns={columns}
        actions={actions}
        data={data?.data ?? []}
        pagination={data?.pagination}
        isLoading={isLoading}
        error={error}
        emptyMessage="No suppliers found"
        addLabel="Add Supplier"
        onAdd={canCreate ? () => open("new") : undefined}
        onExport={hasPermission("finance.tqmsample.supplier.export") ? () => exportM.mutate({ activeFilter: filters.activeFilter }) : undefined}
        exportPending={exportM.isPending}
        onImport={hasPermission("finance.tqmsample.supplier.import") ? () => setImportOpen(true) : undefined}
      />

      <FormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Add Supplier" : "Edit Supplier"}
        description="The code is immutable once created."
        isLoading={createM.isPending || updateM.isPending}
        submitText={editing === "new" ? "Create" : "Update"}
        onSubmit={submit}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="sp-code">Code</Label>
            <Input id="sp-code" value={form.code} disabled={editing !== "new"} required onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sp-name">Name</Label>
            <Input id="sp-name" value={form.name} required onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <Label>Internal (MGT Masterbatch)</Label>
            <Switch checked={form.isInternal} onCheckedChange={(v) => setForm({ ...form, isInternal: v })} />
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
        title="Deactivate Supplier"
        description={deactivating ? `"${deactivating.name}" (${deactivating.code}) will be marked inactive.` : ""}
        variant="warning"
        isLoading={deactivateM.isPending}
        confirmText="Deactivate"
        onConfirm={() => void (deactivating && deactivateM.mutate(String(deactivating.supplierId), { onSuccess: () => setDeactivating(null) }))}
      />

      <MasterImportDialog open={importOpen} onOpenChange={setImportOpen} entity="suppliers" title="Suppliers" />
    </>
  )
}
