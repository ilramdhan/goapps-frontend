"use client"

import { useState } from "react"
import { Pencil, PowerOff } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/common"
import { ConfirmDialog, FormDialog, type ColumnDef, type RowAction } from "@/components/shared"
import { usePermissionContext } from "@/providers/permission-provider"
import {
  useTqmSampleColorsList,
  useTqmSampleBaseColorsList,
  useCreateTqmSampleColor,
  useUpdateTqmSampleColor,
  useDeactivateTqmSampleColor,
  useExportTqmSample,
} from "@/hooks/finance/use-tqm-sample-master"
import { ActiveFilter, toCreateColorPayload, type TqmSampleColor } from "@/types/finance/tqm-sample-master"
import { MasterImportDialog } from "./master-import-dialog"
import { MasterTabShell, DEFAULT_SHELL_FILTERS, useShellFilters, type ShellFilters } from "./master-tab-shell"

type Filters = ShellFilters & { baseColorId: number }

export function ColorTab() {
  const { hasPermission } = usePermissionContext()
  const [filters, setFilters] = useShellFilters<Filters>({ ...DEFAULT_SHELL_FILTERS, baseColorId: 0 })
  const [editing, setEditing] = useState<TqmSampleColor | "new" | null>(null)
  const [deactivating, setDeactivating] = useState<TqmSampleColor | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [form, setForm] = useState({ baseColorId: 0, name: "", isActive: true })

  const { data, isLoading, error } = useTqmSampleColorsList({ ...filters, baseColorId: filters.baseColorId || undefined, sortBy: "color_code" })
  const bases = useTqmSampleBaseColorsList({ page: 1, pageSize: 100, activeFilter: ActiveFilter.ACTIVE_FILTER_ACTIVE })
  const createM = useCreateTqmSampleColor()
  const updateM = useUpdateTqmSampleColor()
  const deactivateM = useDeactivateTqmSampleColor()
  const exportM = useExportTqmSample("colors")

  const open = (row: TqmSampleColor | "new") => {
    setForm(row === "new" ? { baseColorId: filters.baseColorId, name: "", isActive: true } : { baseColorId: row.baseColorId, name: row.name, isActive: row.isActive })
    setEditing(row)
  }

  const submit = async () => {
    try {
      if (editing === "new") {
        // color_code is server-generated (<base>NNN); the payload builder never includes it.
        await createM.mutateAsync(toCreateColorPayload(form))
      } else if (editing) {
        await updateM.mutateAsync({ id: String(editing.colorId), data: { colorId: editing.colorId, name: form.name.trim(), isActive: form.isActive } })
      }
      setEditing(null)
    } catch {
      // toast handled in hook
    }
  }

  const columns: ColumnDef<TqmSampleColor>[] = [
    { id: "colorCode", header: "Color Code", width: "w-[130px]", cell: (r) => <span className="font-mono font-medium">{r.colorCode}</span> },
    { id: "name", header: "Name", accessorKey: "name" },
    { id: "base", header: "Base Color", width: "w-[200px]", cell: (r) => <span><span className="font-mono text-xs text-muted-foreground">{r.baseColorCode}</span> {r.baseColorName}</span> },
    { id: "isActive", header: "Status", width: "w-[100px]", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" /> },
  ]
  const actions: RowAction<TqmSampleColor>[] = []
  if (hasPermission("finance.tqmsample.color.update")) actions.push({ id: "edit", label: "Edit", icon: <Pencil className="h-4 w-4" />, onClick: open })
  if (hasPermission("finance.tqmsample.color.delete")) actions.push({ id: "deactivate", label: "Deactivate", icon: <PowerOff className="h-4 w-4" />, variant: "destructive", onClick: setDeactivating, disabled: (r) => !r.isActive })

  const canCreate = hasPermission("finance.tqmsample.color.create")
  return (
    <>
      <MasterTabShell
        tableId="tqm-sample-colors"
        keyField="colorId"
        filters={filters}
        onFiltersChange={setFilters}
        extraFilters={
          <Select value={String(filters.baseColorId)} onValueChange={(v) => setFilters({ ...filters, baseColorId: Number(v), page: 1 })}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Base color" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="0">All Base Colors</SelectItem>
              {(bases.data?.data ?? []).map((b) => <SelectItem key={b.baseColorId} value={String(b.baseColorId)}>{b.code} - {b.name}</SelectItem>)}
            </SelectContent>
          </Select>
        }
        columns={columns}
        actions={actions}
        data={data?.data ?? []}
        pagination={data?.pagination}
        isLoading={isLoading}
        error={error}
        emptyMessage="No colors found"
        addLabel="Add Color"
        onAdd={canCreate ? () => open("new") : undefined}
        onExport={hasPermission("finance.tqmsample.color.export") ? () => exportM.mutate({ activeFilter: filters.activeFilter, baseColorId: filters.baseColorId }) : undefined}
        exportPending={exportM.isPending}
        onImport={hasPermission("finance.tqmsample.color.import") ? () => setImportOpen(true) : undefined}
      />

      <FormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Add Color" : "Edit Color"}
        description="The color code is generated by the system as base code + 3-digit sequence."
        isLoading={createM.isPending || updateM.isPending}
        submitText={editing === "new" ? "Create" : "Update"}
        onSubmit={submit}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Base Color</Label>
            <Select value={form.baseColorId ? String(form.baseColorId) : ""} onValueChange={(v) => setForm({ ...form, baseColorId: Number(v) })} disabled={editing !== "new"}>
              <SelectTrigger><SelectValue placeholder="Select base color" /></SelectTrigger>
              <SelectContent>
                {(bases.data?.data ?? []).map((b) => <SelectItem key={b.baseColorId} value={String(b.baseColorId)}>{b.code} - {b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="col-name">Name</Label>
            <Input id="col-name" value={form.name} required onChange={(e) => setForm({ ...form, name: e.target.value })} />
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
        title="Deactivate Color"
        description={deactivating ? `"${deactivating.name}" (${deactivating.colorCode}) will be marked inactive.` : ""}
        variant="warning"
        isLoading={deactivateM.isPending}
        confirmText="Deactivate"
        onConfirm={() => void (deactivating && deactivateM.mutate(String(deactivating.colorId), { onSuccess: () => setDeactivating(null) }))}
      />

      <MasterImportDialog open={importOpen} onOpenChange={setImportOpen} entity="colors" title="Colors" note="Color codes are generated by the system; do not supply them. The import is all-or-nothing per file." />
    </>
  )
}
