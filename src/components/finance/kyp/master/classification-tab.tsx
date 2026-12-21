"use client"

import { useState } from "react"
import { Pencil, PowerOff } from "lucide-react"
import { toast } from "sonner"

import { StatusBadge } from "@/components/common"
import { ConfirmDialog, FormDialog, type ColumnDef, type RowAction } from "@/components/shared"
import { usePermissionContext } from "@/providers/permission-provider"
import {
  useKypClassifications,
  useCreateKypClassification,
  useUpdateKypClassification,
  useDeleteKypClassification,
} from "@/hooks/finance/use-kyp-master"
import { validateKypMasterForm, type KypClassification, type KypMasterFormValues } from "@/types/finance/kyp-master"
import { KypMasterShell, KypMasterFields, useKypFilters } from "./kyp-master-shell"

const EMPTY: KypMasterFormValues = { code: "", name: "", sortOrder: "0", isActive: true }

export function ClassificationTab() {
  const { hasPermission } = usePermissionContext()
  const [filters, setFilters] = useKypFilters()
  const [editing, setEditing] = useState<KypClassification | "new" | null>(null)
  const [deactivating, setDeactivating] = useState<KypClassification | null>(null)
  const [form, setForm] = useState<KypMasterFormValues>(EMPTY)

  const { data, isLoading, error } = useKypClassifications(filters)
  const createM = useCreateKypClassification()
  const updateM = useUpdateKypClassification()
  const deleteM = useDeleteKypClassification()

  const open = (row: KypClassification | "new") => {
    setForm(row === "new" ? EMPTY : { code: row.code, name: row.name, sortOrder: String(row.sortOrder), isActive: row.isActive })
    setEditing(row)
  }

  const submit = async () => {
    const isCreate = editing === "new"
    const invalid = validateKypMasterForm(form, isCreate)
    if (invalid) return void toast.error(invalid)
    try {
      if (isCreate) {
        await createM.mutateAsync({ code: form.code.trim(), name: form.name.trim(), sortOrder: Number(form.sortOrder) })
      } else if (editing) {
        await updateM.mutateAsync({
          id: String(editing.classificationId),
          data: { classificationId: editing.classificationId, name: form.name.trim(), sortOrder: Number(form.sortOrder), isActive: form.isActive },
        })
      }
      setEditing(null)
    } catch {
      // toast handled in hook
    }
  }

  const columns: ColumnDef<KypClassification>[] = [
    { id: "code", header: "Code", width: "w-[180px]", cell: (r) => <span className="font-mono font-medium">{r.code}</span> },
    { id: "name", header: "Name", accessorKey: "name" },
    { id: "sortOrder", header: "Order", width: "w-[80px]", cell: (r) => r.sortOrder },
    { id: "isActive", header: "Status", width: "w-[100px]", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" /> },
  ]
  const actions: RowAction<KypClassification>[] = []
  if (hasPermission("finance.kyp.master.update")) actions.push({ id: "edit", label: "Edit", icon: <Pencil className="h-4 w-4" />, onClick: open })
  if (hasPermission("finance.kyp.master.delete")) {
    actions.push({ id: "deactivate", label: "Deactivate", icon: <PowerOff className="h-4 w-4" />, variant: "destructive", onClick: setDeactivating, disabled: (r) => !r.isActive })
  }

  return (
    <>
      <KypMasterShell
        tableId="kyp-classifications"
        keyField="classificationId"
        filters={filters}
        onFiltersChange={setFilters}
        columns={columns}
        actions={actions}
        data={data?.data ?? []}
        pagination={data?.pagination}
        isLoading={isLoading}
        error={error}
        emptyMessage="No classifications found"
        addLabel="Add Classification"
        onAdd={hasPermission("finance.kyp.master.create") ? () => open("new") : undefined}
      />

      <FormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Add Classification" : "Edit Classification"}
        isLoading={createM.isPending || updateM.isPending}
        submitText={editing === "new" ? "Create" : "Update"}
        onSubmit={submit}
      >
        <KypMasterFields idPrefix="kcl" values={form} onChange={setForm} isCreate={editing === "new"} />
      </FormDialog>

      <ConfirmDialog
        open={!!deactivating}
        onOpenChange={(o) => !o && setDeactivating(null)}
        title="Deactivate Classification"
        description={deactivating ? `"${deactivating.name}" (${deactivating.code}) will be marked inactive and can no longer be picked for new KYPs. Existing KYPs keep it.` : ""}
        variant="warning"
        isLoading={deleteM.isPending}
        confirmText="Deactivate"
        onConfirm={() => void (deactivating && deleteM.mutate(String(deactivating.classificationId), { onSuccess: () => setDeactivating(null) }))}
      />
    </>
  )
}
