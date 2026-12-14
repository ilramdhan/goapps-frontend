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
  useTqmSampleLookupsList,
  useCreateTqmSampleLookup,
  useUpdateTqmSampleLookup,
  useDeactivateTqmSampleLookup,
  useExportTqmSample,
} from "@/hooks/finance/use-tqm-sample-master"
import {
  LOOKUP_CATEGORIES,
  READ_ONLY_LOOKUP_CATEGORY,
  type TqmSampleLookup,
  type ListTqmSampleLookupsParams,
} from "@/types/finance/tqm-sample-master"
import { MasterImportDialog } from "./master-import-dialog"
import { MasterTabShell, DEFAULT_SHELL_FILTERS, useShellFilters, type ShellFilters } from "./master-tab-shell"

type Filters = ShellFilters & { category: string }

const WRITABLE_CATEGORIES = LOOKUP_CATEGORIES.filter((c) => c !== READ_ONLY_LOOKUP_CATEGORY)

export function LookupTab() {
  const { hasPermission } = usePermissionContext()
  const [filters, setFilters] = useShellFilters<Filters>({ ...DEFAULT_SHELL_FILTERS, category: "" })
  const [editing, setEditing] = useState<TqmSampleLookup | "new" | null>(null)
  const [deactivating, setDeactivating] = useState<TqmSampleLookup | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [form, setForm] = useState({ category: "POLYMER", code: "", name: "", sortOrder: "0", isActive: true })

  const params: ListTqmSampleLookupsParams = { ...filters, category: filters.category || undefined, sortBy: "category" }
  const { data, isLoading, error } = useTqmSampleLookupsList(params)
  const createM = useCreateTqmSampleLookup()
  const updateM = useUpdateTqmSampleLookup()
  const deactivateM = useDeactivateTqmSampleLookup()
  const exportM = useExportTqmSample("lookups")

  // CURRENCY comes only from the Oracle sync (backend: ErrCurrencyReadOnly), so it is read-only here.
  const viewingCurrency = filters.category === READ_ONLY_LOOKUP_CATEGORY
  const canCreate = hasPermission("finance.tqmsample.lookup.create") && !viewingCurrency
  const canUpdate = hasPermission("finance.tqmsample.lookup.update")
  const canDelete = hasPermission("finance.tqmsample.lookup.delete")
  const writable = (r: TqmSampleLookup) => r.category !== READ_ONLY_LOOKUP_CATEGORY

  const open = (row: TqmSampleLookup | "new") => {
    setForm(
      row === "new"
        ? { category: filters.category || "POLYMER", code: "", name: "", sortOrder: "0", isActive: true }
        : { category: row.category, code: row.code, name: row.name, sortOrder: String(row.sortOrder), isActive: row.isActive }
    )
    setEditing(row)
  }

  const submit = async () => {
    try {
      if (editing === "new") {
        await createM.mutateAsync({ category: form.category, code: form.code.trim().toUpperCase(), name: form.name.trim(), sortOrder: Number(form.sortOrder) || 0 })
      } else if (editing) {
        await updateM.mutateAsync({ id: String(editing.lookupId), data: { lookupId: editing.lookupId, name: form.name.trim(), sortOrder: Number(form.sortOrder) || 0, isActive: form.isActive } })
      }
      setEditing(null)
    } catch {
      // toast handled in hook
    }
  }

  const columns: ColumnDef<TqmSampleLookup>[] = [
    { id: "category", header: "Category", width: "w-[170px]", cell: (r) => <span className="font-mono text-xs">{r.category}</span> },
    { id: "code", header: "Code", width: "w-[130px]", cell: (r) => <span className="font-mono font-medium">{r.code}</span> },
    { id: "name", header: "Name", accessorKey: "name" },
    { id: "sortOrder", header: "Sort", width: "w-[80px]", cell: (r) => <span className="tabular-nums">{r.sortOrder}</span> },
    {
      id: "decimalPlaces",
      header: "Decimals",
      width: "w-[90px]",
      cell: (r) => (r.category === READ_ONLY_LOOKUP_CATEGORY ? <span className="tabular-nums">{r.decimalPlaces}</span> : <span className="text-muted-foreground">-</span>),
    },
    { id: "isActive", header: "Status", width: "w-[100px]", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" /> },
  ]

  const actions: RowAction<TqmSampleLookup>[] = []
  if (canUpdate) actions.push({ id: "edit", label: "Edit", icon: <Pencil className="h-4 w-4" />, onClick: open, disabled: (r) => !writable(r) })
  if (canDelete) actions.push({ id: "deactivate", label: "Deactivate", icon: <PowerOff className="h-4 w-4" />, variant: "destructive", onClick: setDeactivating, disabled: (r) => !writable(r) || !r.isActive })

  return (
    <>
      <MasterTabShell
        tableId="tqm-sample-lookups"
        keyField="lookupId"
        filters={filters}
        onFiltersChange={setFilters}
        extraFilters={
          <Select value={filters.category || "all"} onValueChange={(v) => setFilters({ ...filters, category: v === "all" ? "" : v, page: 1 })}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {LOOKUP_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>{c}{c === READ_ONLY_LOOKUP_CATEGORY ? " (read-only)" : ""}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        columns={columns}
        actions={actions}
        data={data?.data ?? []}
        pagination={data?.pagination}
        isLoading={isLoading}
        error={error}
        emptyMessage="No lookup values found"
        addLabel="Add Lookup"
        onAdd={canCreate ? () => open("new") : undefined}
        onExport={hasPermission("finance.tqmsample.lookup.export") ? () => exportM.mutate({ category: filters.category, activeFilter: filters.activeFilter }) : undefined}
        exportPending={exportM.isPending}
        onImport={canCreate && hasPermission("finance.tqmsample.lookup.import") ? () => setImportOpen(true) : undefined}
      />

      <FormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Add Lookup" : "Edit Lookup"}
        description="Category and code are immutable once created."
        isLoading={createM.isPending || updateM.isPending}
        submitText={editing === "new" ? "Create" : "Update"}
        onSubmit={submit}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })} disabled={editing !== "new"}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {WRITABLE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="lk-code">Code</Label>
            <Input id="lk-code" value={form.code} disabled={editing !== "new"} required onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lk-name">Name</Label>
            <Input id="lk-name" value={form.name} required onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lk-sort">Sort Order</Label>
            <Input id="lk-sort" type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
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
        title="Deactivate Lookup"
        description={deactivating ? `"${deactivating.name}" (${deactivating.category}/${deactivating.code}) will be marked inactive. It can be reactivated via Edit.` : ""}
        variant="warning"
        isLoading={deactivateM.isPending}
        confirmText="Deactivate"
        onConfirm={() => void (deactivating && deactivateM.mutate(String(deactivating.lookupId), { onSuccess: () => setDeactivating(null) }))}
      />

      <MasterImportDialog open={importOpen} onOpenChange={setImportOpen} entity="lookups" title="Lookups" note="Columns: Category, Code, Name, Sort Order. CURRENCY rows cannot be imported here (Oracle sync only)." />
    </>
  )
}
