// KYP master data types: re-exports of the generated types, form helpers and validation.

export { ActiveFilter } from "@/types/generated/finance/v1/uom"

export type {
  KypProcessType,
  KypClassification,
  KypMaterialType,
  KypParamTemplate,
  CreateKypProcessTypeRequest,
  UpdateKypProcessTypeRequest,
  CreateKypClassificationRequest,
  UpdateKypClassificationRequest,
  CreateKypMaterialTypeRequest,
  UpdateKypMaterialTypeRequest,
} from "@/types/generated/finance/v1/kyp_master"

import { ActiveFilter } from "@/types/generated/finance/v1/uom"

export interface ListKypMasterParams {
  page?: number
  pageSize?: number
  search?: string
  activeFilter?: ActiveFilter
  sortBy?: string
  sortOrder?: string
}

export const KYP_ACTIVE_FILTER_OPTIONS = [
  { value: ActiveFilter.ACTIVE_FILTER_UNSPECIFIED, label: "All Status" },
  { value: ActiveFilter.ACTIVE_FILTER_ACTIVE, label: "Active" },
  { value: ActiveFilter.ACTIVE_FILTER_INACTIVE, label: "Inactive" },
]

// ============================================================================
// Limits (mirror the backend domain: services/finance/internal/domain/kyp/master.go)
// ============================================================================

export const KYP_MAX_CODE_LEN = 30
export const KYP_MAX_NAME_LEN = 100
export const KYP_MAX_LABEL_LEN = 100
export const KYP_MAX_UNIT_LEN = 30
export const KYP_MAX_SORT_ORDER = 10000
export const KYP_MAX_TEMPLATE_PARAMS = 50

/** Codes are upper-case, start with a letter and are immutable after creation. */
export const KYP_CODE_PATTERN = /^[A-Z][A-Z0-9_ -]*$/

/** Attribute fields a material type can mark as relevant (order = display order). */
export const KYP_MATERIAL_FIELDS = [
  { value: "SUITABLE_LINE", label: "Suitable Line" },
  { value: "DENIER", label: "Denier" },
  { value: "FILAMENT", label: "Filament" },
  { value: "LUSTER", label: "Luster" },
  { value: "CROSS_SECTION", label: "Cross Section" },
  { value: "SHADE_NAME", label: "Shade Name" },
  { value: "TRIAL_CODE", label: "Trial Code" },
  { value: "ITEM_CODE", label: "Item Code" },
] as const

export function kypFieldLabel(value: string): string {
  return KYP_MATERIAL_FIELDS.find((f) => f.value === value)?.label ?? value
}

// ============================================================================
// Form helpers
// ============================================================================

export interface KypMasterFormValues {
  code: string
  name: string
  sortOrder: string
  isActive: boolean
}

export interface KypParamRow {
  label: string
  unit: string
}

/** Upper-cases code input as the user types (the backend upper-cases too). */
export function normalizeKypCode(input: string): string {
  return input.toUpperCase()
}

/** Returns an error message for the shared master fields, or null when valid. `code` is only checked on create. */
export function validateKypMasterForm(values: KypMasterFormValues, isCreate: boolean): string | null {
  if (isCreate) {
    const code = values.code.trim()
    if (!code) return "Code is required"
    if (code.length > KYP_MAX_CODE_LEN) return `Code must be at most ${KYP_MAX_CODE_LEN} characters`
    if (!KYP_CODE_PATTERN.test(code)) {
      return "Code must start with an uppercase letter and contain only A-Z, 0-9, space, underscore or hyphen"
    }
  }
  const name = values.name.trim()
  if (!name) return "Name is required"
  if ([...name].length > KYP_MAX_NAME_LEN) return `Name must be at most ${KYP_MAX_NAME_LEN} characters`
  const sort = Number(values.sortOrder)
  if (values.sortOrder.trim() === "" || !Number.isInteger(sort) || sort < 0 || sort > KYP_MAX_SORT_ORDER) {
    return `Display order must be a whole number between 0 and ${KYP_MAX_SORT_ORDER}`
  }
  return null
}

/** Returns an error message for the process type parameter template, or null when valid. */
export function validateKypParamRows(rows: KypParamRow[]): string | null {
  if (rows.length > KYP_MAX_TEMPLATE_PARAMS) return `At most ${KYP_MAX_TEMPLATE_PARAMS} parameters`
  for (const [i, r] of rows.entries()) {
    const label = r.label.trim()
    if (!label) return `Parameter ${i + 1}: label is required`
    if ([...label].length > KYP_MAX_LABEL_LEN) return `Parameter ${i + 1}: label must be at most ${KYP_MAX_LABEL_LEN} characters`
    if ([...r.unit.trim()].length > KYP_MAX_UNIT_LEN) return `Parameter ${i + 1}: unit must be at most ${KYP_MAX_UNIT_LEN} characters`
  }
  return null
}

/** Rows to template payload: display order follows the row position. */
export function paramRowsToTemplate(rows: KypParamRow[]) {
  return rows.map((r, i) => ({ label: r.label.trim(), unit: r.unit.trim(), sortOrder: i }))
}

/** True when two row lists describe the same template (so an unchanged template is not re-sent). */
export function sameParamRows(a: KypParamRow[], b: KypParamRow[]): boolean {
  return a.length === b.length && a.every((r, i) => r.label.trim() === b[i].label.trim() && r.unit.trim() === b[i].unit.trim())
}

export function sameStringSet(a: string[], b: string[]): boolean {
  return a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|")
}
