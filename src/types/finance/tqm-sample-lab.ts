// TQM sample lab trial types: generated re-exports, enum helpers and a normalizer.
// poy_kg stays a decimal string end to end. The trial's supplier.is_active is filled by the backend but is not rendered.
import {
  ListTqmSampleLabTrialsByRequestResponse,
  ListTqmSampleLabTrialsResponse,
  TqmSampleLabResult,
  TqmSampleLabTrial,
  TqmSampleLabTrialStatus,
  TqmSampleLabVariant,
} from "@/types/generated/finance/v1/tqm_sample_lab"

export {
  ListTqmSampleLabTrialsByRequestResponse,
  ListTqmSampleLabTrialsResponse,
  TqmSampleLabResult,
  TqmSampleLabTrial,
  TqmSampleLabTrialStatus,
  TqmSampleLabVariant,
}

const TRIAL_PREFIX = "TQM_SAMPLE_LAB_TRIAL_STATUS_"
const RESULT_PREFIX = "TQM_SAMPLE_LAB_RESULT_"

/** Enum -> short code, e.g. "ACCEPTED". */
export const trialStatusCode = (s: TqmSampleLabTrialStatus): string => (TqmSampleLabTrialStatus[s] ?? "").replace(TRIAL_PREFIX, "")
/** "" when unset (UNSPECIFIED / unknown), so "no result" is always the empty string. */
export const resultCode = (r: TqmSampleLabResult): string => {
  const c = (TqmSampleLabResult[r] ?? "").replace(RESULT_PREFIX, "")
  return c === "UNSPECIFIED" ? "" : c
}
/** A trial can be completed when it has variants and every one has a result. */
export const isTrialCompletable = (t: { variants: { result: TqmSampleLabResult }[] }) =>
  t.variants.length > 0 && t.variants.every((v) => resultCode(v.result) !== "")

const TRIAL_LABEL: Record<string, string> = { SENT: "Dikirim", ACCEPTED: "Diterima", DONE: "Selesai", CANCELLED: "Dibatalkan" }
export const trialStatusLabel = (s: TqmSampleLabTrialStatus) => TRIAL_LABEL[trialStatusCode(s)] ?? "-"
export const resultLabel = (r: TqmSampleLabResult) => ({ OK: "OK", NOT_OK: "Not OK" })[resultCode(r)] ?? "Belum ada"

export const TRIAL_STATUS_OPTIONS = Object.keys(TRIAL_LABEL).map((c) => ({
  value: TqmSampleLabTrialStatus[(TRIAL_PREFIX + c) as keyof typeof TqmSampleLabTrialStatus] as number,
  label: TRIAL_LABEL[c],
}))

export const normalizeTrial = (raw: unknown): TqmSampleLabTrial => TqmSampleLabTrial.fromJSON(raw)
export const isInternalTrial = (t: TqmSampleLabTrial) => t.supplier?.isInternal === true

export interface ListTqmSampleLabTrialsParams {
  page: number
  pageSize: number
  status?: number
  search?: string
}

/** Returns an error message (Indonesian) or null. Mirrors LabTrial.SaveResults: dev_no required and unique in the trial. */
export function validateLabVariants(vs: { devNo: string }[]): string | null {
  const seen = new Set<string>()
  for (const [i, v] of vs.entries()) {
    const d = v.devNo.trim()
    if (!d) return `Dev No varian ${i + 1} wajib diisi`
    if (seen.has(d)) return `Dev No ${v.devNo.trim()} dobel`
    seen.add(d)
  }
  return null
}
