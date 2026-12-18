// PPC MLR match types (PL008) — re-export generated types + parsers + UI params.

export type {
  MlrEntry,
  MlrMatchSummary,
  ListMlrEntriesResponse,
  PinMlrEntryRequest,
  PinMlrEntryResponse,
  UnpinMlrEntryResponse,
} from "@/types/generated/ppc/v1/mlr_match"

export {
  ListMlrEntriesResponse as ListMlrEntriesResponseParser,
  PinMlrEntryResponse as PinMlrEntryResponseParser,
  UnpinMlrEntryResponse as UnpinMlrEntryResponseParser,
} from "@/types/generated/ppc/v1/mlr_match"

/** Match status of an MLR entry (mes_match_status); empty = not evaluated yet. */
export const MLR_MATCH_STATUS = {
  MATCHED: "MATCHED",
  UNMATCHED: "UNMATCHED",
  AMBIGUOUS: "AMBIGUOUS",
  PINNED: "PINNED",
} as const

/** Tabs of the list page: "" = all entries. */
export const MLR_STATUS_TABS = [
  { value: "", label: "All" },
  { value: MLR_MATCH_STATUS.MATCHED, label: "Matched" },
  { value: MLR_MATCH_STATUS.UNMATCHED, label: "Unmatched" },
  { value: MLR_MATCH_STATUS.AMBIGUOUS, label: "Ambiguous" },
  { value: MLR_MATCH_STATUS.PINNED, label: "Pinned" },
] as const

/** Why an entry is UNMATCHED (PLD-03). */
export const MLR_REASON_LABELS: Record<string, string> = {
  NO_PRODUCT: "Item not resolved to a product",
  NO_DEMAND: "No demand for this SO",
  DEMAND_NO_PLAN: "Demand has no plan item",
  NO_PLAN: "No plan item on this machine",
}

export const MLR_REASON_OPTIONS = [
  { value: "", label: "All reasons" },
  { value: "NO_PRODUCT", label: "No product" },
  { value: "NO_DEMAND", label: "No demand" },
  { value: "DEMAND_NO_PLAN", label: "Demand, no plan" },
  { value: "NO_PLAN", label: "No plan" },
] as const

export const MLR_AREA_OPTIONS = [
  { value: "", label: "All areas" },
  { value: "TXT", label: "TXT" },
  { value: "SPG", label: "SPG" },
] as const

export interface ListMlrEntriesParams {
  page?: number
  pageSize?: number
  matchStatus?: string
  matchReason?: string
  area?: string
  month?: string
  search?: string
  planItemId?: number
}
