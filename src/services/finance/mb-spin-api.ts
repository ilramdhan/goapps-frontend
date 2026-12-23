// MB Spin API service — non-CRUD action(s): Duplicate (P8), Update-with-cascade (P7-T5)

import type { MBSpin } from "@/types/finance/mb-spin"
import {
  buildBaseErrorMessage,
  normalizeMBSpinDuplicateImpact,
  normalizeReplacePreview,
  normalizeReplaceResult,
  normalizeUnsupersedeResult,
  type NormalizedReplacePreview,
  type NormalizedReplaceResult,
  type NormalizedMBSpinDuplicateImpact,
  type NormalizedUnsupersedeResult,
  type RawMBSpinDuplicateImpact,
} from "@/types/finance/mb-spin"

interface BFFEnvelope<T> {
  base?: { isSuccess?: boolean; message?: string; validationErrors?: unknown }
  data?: T
}

// ⭐ DIPERBARUI 2026-08-31 (P7-T6) — the BFF route
// (/api/v1/finance/mb-spins/[id]/duplicate) already forwards skipped/
// impactPreview/impactTotal* verbatim from DuplicateMBSpinResponse (see that
// route's own comment), but this service previously only read `data` and
// threw the rest away. Now it returns the full shape.
export interface DuplicateMBSpinResult {
  spin: MBSpin
  impact: NormalizedMBSpinDuplicateImpact
}

export interface DuplicateMBSpinInput {
  mbhId: string
  mbsId: string
  // ⭐ DIPERBARUI 2026-08-31 (P4-T5, D6) — optional overrides collected from the
  // duplicate dialog. All three are OPTIONAL on DuplicateMBSpinRequest (proto
  // yarn_master.proto ~line 2151 / generated finance/v1/yarn_master.ts ~line
  // 2475-2496): absent means the backend derives mbsMgtName as "<source> (copy)"
  // and copies mbsDenier/mbsFilament as-is. Passing them lets the user override
  // instead of blindly cloning.
  mbsMgtName?: string
  mbsDenier?: number
  mbsFilament?: number
  // P7 — FG (POY) link for the clone. Optional; 0 / absent = inherit/none.
  fgProductId?: number
  // Optional own LDR for the clone (> 0); sent as mbsRunLdrPct.
  mbsRunLdrPct?: number
  // Target cross section code (master); backend rejects unknown codes (400). Absent = keep source.
  mbsCrossSection?: string
}

// Clones mbsId into a fresh "R and D" draft child under mbhId. mbsMgtName/
// mbsDenier/mbsFilament are forwarded when the caller provides overrides
// (P4-T5); when omitted, the backend falls back to "<source> (copy)" and the
// source's own denier/filament, same as before.
export async function duplicateMBSpin({
  mbhId,
  mbsId,
  mbsMgtName,
  mbsDenier,
  mbsFilament,
  fgProductId,
  mbsRunLdrPct,
  mbsCrossSection,
}: DuplicateMBSpinInput): Promise<DuplicateMBSpinResult> {
  const res = await fetch(`/api/v1/finance/mb-spins/${mbsId}/duplicate`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mbhId, mbsMgtName, mbsDenier, mbsFilament, fgProductId, mbsRunLdrPct, mbsCrossSection }),
  })
  const json = (await res.json()) as BFFEnvelope<MBSpin> & RawMBSpinDuplicateImpact
  if (json.base?.isSuccess === false) {
    throw new Error(buildBaseErrorMessage(json.base, "Failed to duplicate MB Spin"))
  }
  return {
    spin: json.data as MBSpin,
    impact: normalizeMBSpinDuplicateImpact(json),
  }
}

// ⭐ DITAMBAHKAN 2026-08-31 (P7-T5) — PUT /api/v1/finance/mb-spins/[id] now
// forwards the same skipped/impactPreview/impactTotal* fields as the duplicate
// route (see that route's own comment) whenever a denier/filament/dozing
// change triggers a child-recalc cascade (A6/A7). Reuses the exact same
// `{ spin, impact }` shape and normalizer as duplicateMBSpin() above — the
// wire shape is identical, so there is no separate "UpdateMBSpinResult" type.
export interface UpdateMBSpinResult {
  spin: MBSpin
  impact: NormalizedMBSpinDuplicateImpact
}

export interface UpdateMBSpinInput {
  mbhId: string
  mbsId: string
  mbsMgtName?: string
  mbsDenier?: number
  mbsFilament?: number
  mbsDozing?: number
  mbsMbCosting?: string
  mbsCc?: string
  mbsCostRateMkt?: number
  mbsStatus?: string
  mbsLdrPrsn?: number
  mbsRunLdrPct?: number
  mbsFinalProduct?: string
  mbsIsActive?: boolean
  mbsLdrAdjustmentPct?: number
  mbsLdrLockActual?: boolean
  /** Manual FG link (P8): >0 link, 0 remove, omitted = unchanged. */
  fgProductId?: number
}

// Updates mbsId and returns the saved spin plus whatever cascade result the
// backend ran (skip list + D24 impact preview), so the caller can show a
// summary instead of silently discarding it, same as duplicateMBSpin().
export async function updateMBSpin({ mbsId, ...body }: UpdateMBSpinInput): Promise<UpdateMBSpinResult> {
  const res = await fetch(`/api/v1/finance/mb-spins/${mbsId}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mbsId, ...body }),
  })
  const json = (await res.json()) as BFFEnvelope<MBSpin> & RawMBSpinDuplicateImpact
  if (json.base?.isSuccess === false) {
    throw new Error(buildBaseErrorMessage(json.base, "Failed to update MB Spin"))
  }
  return {
    spin: json.data as MBSpin,
    impact: normalizeMBSpinDuplicateImpact(json),
  }
}

// ============================================================================
// P7 — Un-supersede (revert a legacy spin's supersede; RPC UnsupersedeMBSpin)
// ============================================================================

export interface UnsupersedeMBSpinInput {
  mbsId: string
  /** Parent MB Head UUID (optional; the backend ignores it when empty). */
  mbhId?: string
}

// Forwards paramsReverted + skipped so the caller can show the revert summary.
export async function unsupersedeMBSpin({
  mbsId,
  mbhId,
}: UnsupersedeMBSpinInput): Promise<NormalizedUnsupersedeResult> {
  const res = await fetch(`/api/v1/finance/mb-spins/${mbsId}/unsupersede`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mbhId: mbhId ?? "" }),
  })
  const json = (await res.json()) as BFFEnvelope<MBSpin> & Record<string, unknown>
  if (json.base?.isSuccess === false) {
    throw new Error(json.base.message || "Failed to un-supersede MB Spin")
  }
  return normalizeUnsupersedeResult(json as unknown as Record<string, unknown>)
}

// ============================================================================
// Replace spin: the selected spin (newMbsId) replaces mbsId for all FG products.
// ============================================================================

export async function previewReplaceMBSpin(mbsId: string, newMbsId: string): Promise<NormalizedReplacePreview> {
  const res = await fetch(
    `/api/v1/finance/mb-spins/${mbsId}/replace-preview?new_mbs_id=${encodeURIComponent(newMbsId)}`,
    { method: "GET", credentials: "include" }
  )
  const json = (await res.json()) as BFFEnvelope<unknown>
  if (json.base?.isSuccess === false) {
    throw new Error(buildBaseErrorMessage(json.base, "Failed to load replace preview"))
  }
  return normalizeReplacePreview(json.data as Record<string, unknown> | undefined)
}

export interface ReplaceMBSpinInput {
  mbsId: string
  newMbsId: string
}

export async function replaceMBSpin({ mbsId, newMbsId }: ReplaceMBSpinInput): Promise<NormalizedReplaceResult> {
  const res = await fetch(`/api/v1/finance/mb-spins/${mbsId}/replace`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ newMbsId }),
  })
  const json = (await res.json()) as BFFEnvelope<unknown>
  if (json.base?.isSuccess === false) {
    throw new Error(buildBaseErrorMessage(json.base, "Failed to replace MB Spin"))
  }
  return normalizeReplaceResult(json.data as Record<string, unknown> | undefined)
}
