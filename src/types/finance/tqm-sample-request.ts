// TQM sample request types: re-exports of the generated types plus enum <-> label helpers.
// Money, qty and weight stay decimal strings end to end (never parseFloat them).
import type { TqmSampleAdviceDetail } from "@/types/generated/finance/v1/tqm_sample_request"

export {
  TqmSampleRequestType,
  TqmSampleRequestStatus,
  TqmSampleColorDetail,
  TqmSampleAdviceDetail,
  TqmSampleAdviceItem,
  TqmSampleRequest,
  TqmSampleRequestHistoryEntry,
  ListTqmSampleRequestsResponse,
  GetTqmSampleRequestResponse,
  ListTqmSampleRequestHistoryResponse,
} from "@/types/generated/finance/v1/tqm_sample_request"

import { TqmSampleRequestStatus, TqmSampleRequestType } from "@/types/generated/finance/v1/tqm_sample_request"

export const MAX_ADVICE_ITEMS = 200

const PREFIX_STATUS = "TQM_SAMPLE_REQUEST_STATUS_"
const PREFIX_TYPE = "TQM_SAMPLE_REQUEST_TYPE_"

/** Enum -> short code used by request-actions and StatusBadge, e.g. "DRAFT". */
export const statusCode = (s: TqmSampleRequestStatus): string => (TqmSampleRequestStatus[s] ?? "").replace(PREFIX_STATUS, "")
export const typeCode = (t: TqmSampleRequestType): string => (TqmSampleRequestType[t] ?? "").replace(PREFIX_TYPE, "")

const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft", SUBMITTED: "Submitted", APPROVED: "Approved", REJECTED: "Rejected", LAB_TRIAL: "Lab Trial",
  RESULT: "Result", READY_TO_SEND: "Ready to Send", DESPATCHED: "Despatched", FEEDBACK: "Feedback", CLOSED: "Closed", CANCELLED: "Cancelled",
}
export const statusLabel = (s: TqmSampleRequestStatus) => STATUS_LABEL[statusCode(s)] ?? "-"
export const typeLabel = (t: TqmSampleRequestType) => (typeCode(t) === "COLOR" ? "Color" : typeCode(t) === "SAMPLE" ? "Sample" : "-")

export const STATUS_OPTIONS = Object.keys(STATUS_LABEL).map((code) => ({
  value: TqmSampleRequestStatus[(PREFIX_STATUS + code) as keyof typeof TqmSampleRequestStatus] as number,
  label: STATUS_LABEL[code],
}))
export const TYPE_OPTIONS = [
  { value: TqmSampleRequestType.TQM_SAMPLE_REQUEST_TYPE_COLOR as number, label: "Color" },
  { value: TqmSampleRequestType.TQM_SAMPLE_REQUEST_TYPE_SAMPLE as number, label: "Sample" },
]

export interface ListTqmSampleRequestsParams {
  page: number
  pageSize: number
  search?: string
  type?: number
  status?: number
  customerCode?: string
  dateFrom?: string
  dateTo?: string
  sortBy?: string
  sortOrder?: string
}

/** Decimal-string input guard (matches the proto pattern; empty allowed). Never converts to a number. */
export const isDecimalString = (v: string) => /^$|^[0-9]{1,12}(\.[0-9]{1,6})?$/.test(v)

/** Typing guard: accepts partial input such as "1." (strict pattern is enforced on save). */
export const isDecimalTyping = (v: string) => /^[0-9]{0,12}(\.[0-9]{0,6})?$/.test(v)

/** True when every advice money/qty field is empty or strictly valid (no trailing dot). */
export const adviceDecimalsValid = (a: TqmSampleAdviceDetail) =>
  [a.insuranceCost, a.domesticCost, a.estimatedSellingPrice].every(isDecimalString) &&
  a.items.every((it) => [it.qty, it.price, it.netWeightKg].every((v) => isDecimalString(String(v ?? ""))))
