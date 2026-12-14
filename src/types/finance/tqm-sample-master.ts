// TQM sample master types: re-exports of the generated types, camel/snake tolerant normalizers, form helpers.

export {
  ActiveFilter,
} from "@/types/generated/finance/v1/uom"
export type { ImportError } from "@/types/generated/finance/v1/uom"

export type {
  TqmSampleLookup,
  TqmSampleBaseColor,
  TqmSampleColor,
  TqmSampleSupplier,
  CreateTqmSampleLookupRequest,
  UpdateTqmSampleLookupRequest,
  CreateTqmSampleBaseColorRequest,
  UpdateTqmSampleBaseColorRequest,
  CreateTqmSampleColorRequest,
  UpdateTqmSampleColorRequest,
  CreateTqmSampleSupplierRequest,
  UpdateTqmSampleSupplierRequest,
  ImportTqmSampleLookupsResponse as TqmSampleImportResponse,
} from "@/types/generated/finance/v1/tqm_sample_master"

import { ActiveFilter } from "@/types/generated/finance/v1/uom"
import type {
  TqmSampleLookup,
  TqmSampleBaseColor,
  TqmSampleColor,
  TqmSampleSupplier,
  CreateTqmSampleColorRequest,
} from "@/types/generated/finance/v1/tqm_sample_master"

// ============================================================================
// Normalizers (camelCase or snake_case in, typed object out)
// ============================================================================

type Raw = Record<string, unknown>

function pick(raw: Raw, camel: string): unknown {
  return raw[camel] ?? raw[camel.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)]
}
const str = (raw: Raw, k: string) => String(pick(raw, k) ?? "")
const num = (raw: Raw, k: string) => Number(pick(raw, k) ?? 0) || 0
const bool = (raw: Raw, k: string) => Boolean(pick(raw, k))

export function normalizeTqmSampleLookup(raw: Raw): TqmSampleLookup {
  return {
    lookupId: num(raw, "lookupId"),
    category: str(raw, "category"),
    code: str(raw, "code"),
    name: str(raw, "name"),
    sortOrder: num(raw, "sortOrder"),
    isActive: bool(raw, "isActive"),
    decimalPlaces: num(raw, "decimalPlaces"),
    audit: pick(raw, "audit") as TqmSampleLookup["audit"],
  }
}

export function normalizeTqmSampleBaseColor(raw: Raw): TqmSampleBaseColor {
  return {
    baseColorId: num(raw, "baseColorId"),
    code: str(raw, "code"),
    name: str(raw, "name"),
    isActive: bool(raw, "isActive"),
    audit: pick(raw, "audit") as TqmSampleBaseColor["audit"],
  }
}

export function normalizeTqmSampleColor(raw: Raw): TqmSampleColor {
  return {
    colorId: num(raw, "colorId"),
    baseColorId: num(raw, "baseColorId"),
    colorCode: str(raw, "colorCode"),
    name: str(raw, "name"),
    isActive: bool(raw, "isActive"),
    baseColorCode: str(raw, "baseColorCode"),
    baseColorName: str(raw, "baseColorName"),
    audit: pick(raw, "audit") as TqmSampleColor["audit"],
  }
}

export function normalizeTqmSampleSupplier(raw: Raw): TqmSampleSupplier {
  return {
    supplierId: num(raw, "supplierId"),
    code: str(raw, "code"),
    name: str(raw, "name"),
    isInternal: bool(raw, "isInternal"),
    isActive: bool(raw, "isActive"),
    audit: pick(raw, "audit") as TqmSampleSupplier["audit"],
  }
}

// ============================================================================
// Payload builders
// ============================================================================

/** color_code is server-generated (<base>NNN): only baseColorId and name are ever sent. */
export function toCreateColorPayload(form: { baseColorId: number; name: string }): CreateTqmSampleColorRequest {
  return { baseColorId: Number(form.baseColorId), name: form.name.trim() }
}

// ============================================================================
// Params / options
// ============================================================================

export type DuplicateAction = "skip" | "update" | "error"

interface BaseParams {
  page?: number
  pageSize?: number
  search?: string
  activeFilter?: ActiveFilter
  sortBy?: string
  sortOrder?: string
}
export interface ListTqmSampleLookupsParams extends BaseParams {
  category?: string
}
export type ListTqmSampleBaseColorsParams = BaseParams
export interface ListTqmSampleColorsParams extends BaseParams {
  baseColorId?: number
}
export type ListTqmSampleSuppliersParams = BaseParams

export const ACTIVE_FILTER_OPTIONS = [
  { value: ActiveFilter.ACTIVE_FILTER_UNSPECIFIED, label: "All Status" },
  { value: ActiveFilter.ACTIVE_FILTER_ACTIVE, label: "Active" },
  { value: ActiveFilter.ACTIVE_FILTER_INACTIVE, label: "Inactive" },
]

export const LOOKUP_CATEGORIES = [
  "SAMPLE_FORM", "POLYMER", "LUSTER", "CROSS_SECTION", "FASTNESS", "END_USE", "MATCHING",
  "LIGHT_SOURCE", "SEND_SUBJECT", "FB_STATUS", "COMMERCIAL_STATUS", "COURIER", "SEND_REASON", "CURRENCY",
] as const

/** CURRENCY is owned by the Oracle sync: the backend rejects create/import for it (ErrCurrencyReadOnly). */
export const READ_ONLY_LOOKUP_CATEGORY = "CURRENCY"
