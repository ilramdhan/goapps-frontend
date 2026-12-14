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
  useTqmSampleBaseColorsList,
  useCreateTqmSampleBaseColor,
  useUpdateTqmSampleBaseColor,
  useDeactivateTqmSampleBaseColor,
  useExportTqmSample,
} from "@/hooks/finance/use-tqm-sample-master"
import type { TqmSampleBaseColor } from "@/types/finance/tqm-sample-master"
import { MasterImportDialog } from "./master-import-dialog"
import { MasterTabShell, DEFAULT_SHELL_FILTERS, useShellFilters } from "./master-tab-shell"

export function BaseColorTab() {
  const { hasPermission } = usePermissionContext()
  const [filters, setFilters] = useShellFilters({ ...DEFAULT_SHELL_FILTERS })
  const [editing, setEditing] = useState<TqmSampleBaseColor | "new" | null>(null)
  const [deactivating, setDeactivating] = useState<TqmSampleBaseColor | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [form, setForm] = useState({ code: "", name: "", isActive: true })

  const { data, isLoading, error } = useTqmSampleBaseColorsList(filters)
  const createM = useCreateTqmSampleBaseColor()
  const updateM = useUpdateTqmSampleBaseColor()
  const deactivateM = useDeactivateTqmSampleBaseColor()
  const exportM = useExportTqmSample("base-colors")

  const open = (row: TqmSampleBaseColor | "new") => {
    setForm(row === "new" ? { code: "", name: "", isActive: true } : { code: row.code, name: row.name, isActive: row.isActive })
    setEditing(row)
  }

  const submit = async () => {
    try {
      if (editing === "new") {
        await createM.mutateAsync({ code: form.code.trim(), name: form.name.trim() })
      } else if (editing) {
        await updateM.mutateAsync({ id: String(editing.baseColorId), data: { baseColorId: editing.baseColorId, name: form.name.trim(), isActive: form.isActive } })
      }
      setEditing(null)
    } catch {
      // toast handled in hook
    }
  }

  const columns: ColumnDef<TqmSampleBaseColor>[] = [
    { id: "code", header: "Code", width: "w-[130px]", cell: (r) => <span className="font-mono font-medium">{r.code}</span> },
    { id: "name", header: "Name", accessorKey: "name" },
    { id: "isActive", header: "Status", width: "w-[100px]", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" /> },
  ]
  const actions: RowAction<TqmSampleBaseColor>[] = []
  if (hasPermission("finance.tqmsample.basecolor.update")) actions.push({ id: "edit", label: "Edit", icon: <Pencil className="h-4 w-4" />, onClick: open })
  if (hasPermission("finance.tqmsample.basecolor.delete")) actions.push({ id: "deactivate", label: "Deactivate", icon: <PowerOff className="h-4 w-4" />, variant: "destructive", onClick: setDeactivating, disabled: (r) => !r.isActive })

  const canCreate = hasPermission("finance.tqmsample.basecolor.create")
  return (
    <>
      <MasterTabShell
        tableId="tqm-sample-base-colors"
        keyField="baseColorId"
        filters={filters}
        onFiltersChange={setFilters}
        columns={columns}
        actions={actions}
        data={data?.data ?? []}
        pagination={data?.pagination}
        isLoading={isLoading}
        error={error}
        emptyMessage="No base colors found"
        addLabel="Add Base Color"
        onAdd={canCreate ? () => open("new") : undefined}
        onExport={hasPermission("finance.tqmsample.basecolor.export") ? () => exportM.mutate({ activeFilter: filters.activeFilter }) : undefined}
        exportPending={exportM.isPending}
        onImport={hasPermission("finance.tqmsample.basecolor.import") ? () => setImportOpen(true) : undefined}
      />

      <FormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Add Base Color" : "Edit Base Color"}
        description="The code is the prefix of every color code generated under it and cannot change."
        isLoading={createM.isPending || updateM.isPending}
        submitText={editing === "new" ? "Create" : "Update"}
        onSubmit={submit}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bc-code">Code</Label>
            <Input id="bc-code" value={form.code} disabled={editing !== "new"} required onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bc-name">Name</Label>
            <Input id="bc-name" value={form.name} required onChange={(e) => setForm({ ...form, name: e.target.value })} />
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
        title="Deactivate Base Color"
        description={deactivating ? `"${deactivating.name}" (${deactivating.code}) will be marked inactive; no new colors can be added under it.` : ""}
        variant="warning"
        isLoading={deactivateM.isPending}
        confirmText="Deactivate"
        onConfirm={() => void (deactivating && deactivateM.mutate(String(deactivating.baseColorId), { onSuccess: () => setDeactivating(null) }))}
      />

      <MasterImportDialog open={importOpen} onOpenChange={setImportOpen} entity="base-colors" title="Base Colors" />
    </>
  )
}
