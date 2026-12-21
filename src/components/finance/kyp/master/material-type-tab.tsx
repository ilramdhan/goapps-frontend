"use client"

import { useState } from "react"
import { Pencil, PowerOff } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/common"
import { ConfirmDialog, FormDialog, type ColumnDef, type RowAction } from "@/components/shared"
import { usePermissionContext } from "@/providers/permission-provider"
import {
  useKypMaterialTypes,
  useCreateKypMaterialType,
  useUpdateKypMaterialType,
  useDeleteKypMaterialType,
} from "@/hooks/finance/use-kyp-master"
import {
  KYP_MATERIAL_FIELDS,
  kypFieldLabel,
  sameStringSet,
  validateKypMasterForm,
  type KypMaterialType,
  type KypMasterFormValues,
} from "@/types/finance/kyp-master"
import { KypMasterShell, KypMasterFields, useKypFilters } from "./kyp-master-shell"

const EMPTY: KypMasterFormValues = { code: "", name: "", sortOrder: "0", isActive: true }

export function MaterialTypeTab() {
  const { hasPermission } = usePermissionContext()
  const [filters, setFilters] = useKypFilters()
  const [editing, setEditing] = useState<KypMaterialType | "new" | null>(null)
  const [deactivating, setDeactivating] = useState<KypMaterialType | null>(null)
  const [form, setForm] = useState<KypMasterFormValues>(EMPTY)
  const [fields, setFields] = useState<string[]>([])

  const { data, isLoading, error } = useKypMaterialTypes(filters)
  const createM = useCreateKypMaterialType()
  const updateM = useUpdateKypMaterialType()
  const deleteM = useDeleteKypMaterialType()

  const open = (row: KypMaterialType | "new") => {
    setForm(row === "new" ? EMPTY : { code: row.code, name: row.name, sortOrder: String(row.sortOrder), isActive: row.isActive })
    setFields(row === "new" ? [] : [...row.relevantFields])
    setEditing(row)
  }

  const toggleField = (value: string, on: boolean) =>
    setFields((prev) => (on ? [...prev, value] : prev.filter((f) => f !== value)))

  const submit = async () => {
    const isCreate = editing === "new"
    const invalid = validateKypMasterForm(form, isCreate)
    if (invalid) return void toast.error(invalid)
    // Keep the canonical field order regardless of click order.
    const relevantFields = KYP_MATERIAL_FIELDS.map((f) => f.value as string).filter((v) => fields.includes(v))
    try {
      if (isCreate) {
        await createM.mutateAsync({ code: form.code.trim(), name: form.name.trim(), sortOrder: Number(form.sortOrder), relevantFields })
      } else if (editing) {
        const changed = !sameStringSet(relevantFields, editing.relevantFields)
        await updateM.mutateAsync({
          id: String(editing.materialTypeId),
          data: {
            materialTypeId: editing.materialTypeId,
            name: form.name.trim(),
            sortOrder: Number(form.sortOrder),
            isActive: form.isActive,
            replaceRelevantFields: changed,
            relevantFields: changed ? relevantFields : [],
          },
        })
      }
      setEditing(null)
    } catch {
      // toast handled in hook
    }
  }

  const columns: ColumnDef<KypMaterialType>[] = [
    { id: "code", header: "Code", width: "w-[160px]", cell: (r) => <span className="font-mono font-medium">{r.code}</span> },
    { id: "name", header: "Name", accessorKey: "name" },
    {
      id: "relevantFields",
      header: "Relevant fields",
      hideOnMobile: true,
      cell: (r) =>
        r.relevantFields.length === 0 ? (
          <span className="text-muted-foreground">-</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {r.relevantFields.map((f) => <Badge key={f} variant="outline">{kypFieldLabel(f)}</Badge>)}
          </div>
        ),
    },
    { id: "sortOrder", header: "Order", width: "w-[80px]", cell: (r) => r.sortOrder },
    { id: "isActive", header: "Status", width: "w-[100px]", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" /> },
  ]
  const actions: RowAction<KypMaterialType>[] = []
  if (hasPermission("finance.kyp.master.update")) actions.push({ id: "edit", label: "Edit", icon: <Pencil className="h-4 w-4" />, onClick: open })
  if (hasPermission("finance.kyp.master.delete")) {
    actions.push({ id: "deactivate", label: "Deactivate", icon: <PowerOff className="h-4 w-4" />, variant: "destructive", onClick: setDeactivating, disabled: (r) => !r.isActive })
  }

  return (
    <>
      <KypMasterShell
        tableId="kyp-material-types"
        keyField="materialTypeId"
        filters={filters}
        onFiltersChange={setFilters}
        columns={columns}
        actions={actions}
        data={data?.data ?? []}
        pagination={data?.pagination}
        isLoading={isLoading}
        error={error}
        emptyMessage="No material types found"
        addLabel="Add Material Type"
        onAdd={hasPermission("finance.kyp.master.create") ? () => open("new") : undefined}
      />

      <FormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Add Material Type" : "Edit Material Type"}
        description="The name is the first part of the generated material name."
        isLoading={createM.isPending || updateM.isPending}
        submitText={editing === "new" ? "Create" : "Update"}
        size="lg"
        onSubmit={submit}
      >
        <div className="space-y-4">
          <KypMasterFields idPrefix="kmt" values={form} onChange={setForm} isCreate={editing === "new"} />
          <div className="space-y-2">
            <Label>Relevant attribute fields</Label>
            <p className="text-xs text-muted-foreground">Fields the KYP editor shows for materials of this type.</p>
            <div className="grid grid-cols-2 gap-2">
              {KYP_MATERIAL_FIELDS.map((f) => (
                <label key={f.value} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={fields.includes(f.value)} onCheckedChange={(c) => toggleField(f.value, c === true)} />
                  {f.label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </FormDialog>

      <ConfirmDialog
        open={!!deactivating}
        onOpenChange={(o) => !o && setDeactivating(null)}
        title="Deactivate Material Type"
        description={deactivating ? `"${deactivating.name}" (${deactivating.code}) will be marked inactive and can no longer be picked for new materials. Existing KYPs keep it.` : ""}
        variant="warning"
        isLoading={deleteM.isPending}
        confirmText="Deactivate"
        onConfirm={() => void (deactivating && deleteM.mutate(String(deactivating.materialTypeId), { onSuccess: () => setDeactivating(null) }))}
      />
    </>
  )
}
