"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, Pencil, Plus, PowerOff, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/common"
import { ConfirmDialog, FormDialog, type ColumnDef, type RowAction } from "@/components/shared"
import { usePermissionContext } from "@/providers/permission-provider"
import {
  useKypProcessTypes,
  useCreateKypProcessType,
  useUpdateKypProcessType,
  useDeleteKypProcessType,
} from "@/hooks/finance/use-kyp-master"
import {
  KYP_MAX_LABEL_LEN,
  KYP_MAX_TEMPLATE_PARAMS,
  KYP_MAX_UNIT_LEN,
  paramRowsToTemplate,
  sameParamRows,
  validateKypMasterForm,
  validateKypParamRows,
  type KypMasterFormValues,
  type KypParamRow,
  type KypProcessType,
} from "@/types/finance/kyp-master"
import { KypMasterShell, KypMasterFields, useKypFilters } from "./kyp-master-shell"

const EMPTY: KypMasterFormValues = { code: "", name: "", sortOrder: "0", isActive: true }

function templateRows(row: KypProcessType): KypParamRow[] {
  return [...row.params].sort((a, b) => a.sortOrder - b.sortOrder).map((p) => ({ label: p.label, unit: p.unit }))
}

/** Editor for the ordered parameter template (label + unit rows). */
export function ParamTemplateEditor({ rows, onChange }: { rows: KypParamRow[]; onChange: (rows: KypParamRow[]) => void }) {
  const update = (i: number, patch: Partial<KypParamRow>) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const remove = (i: number) => onChange(rows.filter((_, idx) => idx !== i))
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= rows.length) return
    const next = [...rows]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Parameter template</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={rows.length >= KYP_MAX_TEMPLATE_PARAMS}
          onClick={() => onChange([...rows, { label: "", unit: "" }])}
        >
          <Plus className="mr-1 h-4 w-4" /> Add parameter
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Pre-fills the parameter rows of a KYP step (max {KYP_MAX_TEMPLATE_PARAMS}). Saving replaces the whole template.
      </p>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-center text-sm text-muted-foreground">No template parameters</p>
      ) : (
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-6 text-right text-xs text-muted-foreground">{i + 1}</span>
              <Input
                aria-label={`Parameter ${i + 1} label`}
                placeholder="Label"
                value={r.label}
                maxLength={KYP_MAX_LABEL_LEN}
                onChange={(e) => update(i, { label: e.target.value })}
              />
              <Input
                aria-label={`Parameter ${i + 1} unit`}
                placeholder="Unit"
                className="w-28"
                value={r.unit}
                maxLength={KYP_MAX_UNIT_LEN}
                onChange={(e) => update(i, { unit: e.target.value })}
              />
              <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Remove parameter" onClick={() => remove(i)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function ProcessTypeTab() {
  const { hasPermission } = usePermissionContext()
  const [filters, setFilters] = useKypFilters()
  const [editing, setEditing] = useState<KypProcessType | "new" | null>(null)
  const [deactivating, setDeactivating] = useState<KypProcessType | null>(null)
  const [form, setForm] = useState<KypMasterFormValues>(EMPTY)
  const [rows, setRows] = useState<KypParamRow[]>([])

  const { data, isLoading, error } = useKypProcessTypes(filters)
  const createM = useCreateKypProcessType()
  const updateM = useUpdateKypProcessType()
  const deleteM = useDeleteKypProcessType()

  const open = (row: KypProcessType | "new") => {
    setForm(row === "new" ? EMPTY : { code: row.code, name: row.name, sortOrder: String(row.sortOrder), isActive: row.isActive })
    setRows(row === "new" ? [] : templateRows(row))
    setEditing(row)
  }

  const submit = async () => {
    const isCreate = editing === "new"
    const invalid = validateKypMasterForm(form, isCreate) ?? validateKypParamRows(rows)
    if (invalid) return void toast.error(invalid)
    try {
      if (isCreate) {
        await createM.mutateAsync({
          code: form.code.trim(),
          name: form.name.trim(),
          sortOrder: Number(form.sortOrder),
          params: paramRowsToTemplate(rows),
        })
      } else if (editing) {
        const changed = !sameParamRows(rows, templateRows(editing))
        await updateM.mutateAsync({
          id: String(editing.processTypeId),
          data: {
            processTypeId: editing.processTypeId,
            name: form.name.trim(),
            sortOrder: Number(form.sortOrder),
            isActive: form.isActive,
            replaceParams: changed,
            params: changed ? paramRowsToTemplate(rows) : [],
          },
        })
      }
      setEditing(null)
    } catch {
      // toast handled in hook
    }
  }

  const columns: ColumnDef<KypProcessType>[] = [
    { id: "code", header: "Code", width: "w-[200px]", cell: (r) => <span className="font-mono font-medium">{r.code}</span> },
    { id: "name", header: "Name", accessorKey: "name" },
    {
      id: "params",
      header: "Template parameters",
      hideOnMobile: true,
      cell: (r) =>
        r.params.length === 0 ? (
          <span className="text-muted-foreground">-</span>
        ) : (
          <Badge variant="outline">{r.params.length} parameter{r.params.length === 1 ? "" : "s"}</Badge>
        ),
    },
    { id: "sortOrder", header: "Order", width: "w-[80px]", cell: (r) => r.sortOrder },
    { id: "isActive", header: "Status", width: "w-[100px]", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" /> },
  ]
  const actions: RowAction<KypProcessType>[] = []
  if (hasPermission("finance.kyp.master.update")) actions.push({ id: "edit", label: "Edit", icon: <Pencil className="h-4 w-4" />, onClick: open })
  if (hasPermission("finance.kyp.master.delete")) {
    actions.push({ id: "deactivate", label: "Deactivate", icon: <PowerOff className="h-4 w-4" />, variant: "destructive", onClick: setDeactivating, disabled: (r) => !r.isActive })
  }

  return (
    <>
      <KypMasterShell
        tableId="kyp-process-types"
        keyField="processTypeId"
        filters={filters}
        onFiltersChange={setFilters}
        columns={columns}
        actions={actions}
        data={data?.data ?? []}
        pagination={data?.pagination}
        isLoading={isLoading}
        error={error}
        emptyMessage="No process types found"
        addLabel="Add Process Type"
        onAdd={hasPermission("finance.kyp.master.create") ? () => open("new") : undefined}
      />

      <FormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Add Process Type" : "Edit Process Type"}
        isLoading={createM.isPending || updateM.isPending}
        submitText={editing === "new" ? "Create" : "Update"}
        size="xl"
        onSubmit={submit}
      >
        <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
          <KypMasterFields idPrefix="kpt" values={form} onChange={setForm} isCreate={editing === "new"} />
          <ParamTemplateEditor rows={rows} onChange={setRows} />
        </div>
      </FormDialog>

      <ConfirmDialog
        open={!!deactivating}
        onOpenChange={(o) => !o && setDeactivating(null)}
        title="Deactivate Process Type"
        description={deactivating ? `"${deactivating.name}" (${deactivating.code}) will be marked inactive and can no longer be picked for new process steps. Existing KYPs keep it.` : ""}
        variant="warning"
        isLoading={deleteM.isPending}
        confirmText="Deactivate"
        onConfirm={() => void (deactivating && deleteM.mutate(String(deactivating.processTypeId), { onSuccess: () => setDeactivating(null) }))}
      />
    </>
  )
}
