// KYP document types: re-exports of the generated types, editor state, payload builder and client-side checks.
// The backend stays the authority (graph rules, master codes, customer snapshot); these checks only catch
// the obvious mistakes before a round-trip. Limits mirror services/finance/internal/domain/kyp/document.go.

import {
  KypInputPosition,
  KypRevisionStatus,
  KypSourceType,
  KypTwistDirection,
  type KypHeaderData,
  type KypMaterialData,
  type KypMaterialSourceData,
  type KypPackingData,
  type KypRevision,
  type KypStepMachine,
  type KypStepParamData,
  type KypStepSourceData,
  type SaveRevisionRequest,
} from "@/types/generated/finance/v1/kyp"
import type { KypMaterialType, KypParamTemplate } from "@/types/generated/finance/v1/kyp_master"
import { ApiError } from "@/lib/api"

export { KypInputPosition, KypRevisionStatus, KypSourceType, KypTwistDirection }
export type {
  Kyp,
  KypRevision,
  KypRevisionSummary,
  KypHeaderData,
  KypMaterialData,
  KypMaterialSourceData,
  KypPackingData,
  KypStepSourceData,
  KypStepParamData,
  KypStepMachine,
  SaveRevisionRequest,
} from "@/types/generated/finance/v1/kyp"

// ============================================================================
// Limits (backend domain)
// ============================================================================

export const KYP_MAX_NAME_LEN = 100
export const KYP_MAX_MATERIALS = 100
export const KYP_MAX_STEPS = 100
export const KYP_MAX_STEP_INPUTS = 20
export const KYP_MAX_MATERIAL_SOURCES = 20
export const KYP_MAX_STEP_MACHINES = 10
export const KYP_MAX_STEP_PARAMS = 50
export const KYP_MAX_GROUP_NO = 50
export const KYP_MAX_DENIER = 100000
export const KYP_MAX_ENDS = 999
export const KYP_MAX_STEP_LABEL_LEN = 10
export const KYP_MAX_DUPLICATE_NOTE_LEN = 500
export const KYP_MAX_CUSTOMER_NAME_LEN = 200
/** Text limits of the SaveRevision request (proto buf.validate). */
export const KYP_TEXT_LIMITS = {
  materialText: 100,
  materialCode: 50,
  outputText: 500,
  stepNotes: 1000,
  paramLabel: 100,
  paramValue: 200,
  paramUnit: 30,
} as const

const LABEL_PATTERN = /^[A-Z][A-Z0-9]*$/
const TPM_PATTERN = /^[0-9]{1,6}(\.[0-9]{1,4})?$/
const WEIGHT_PATTERN = /^[0-9]{1,6}(\.[0-9]{1,3})?$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

// ============================================================================
// List params & status
// ============================================================================

export interface ListKypsParams {
  page: number
  pageSize: number
  search: string
  classificationCode: string
  /** Status of the newest revision (a RELEASED KYP with a newer DRAFT is listed as DRAFT). */
  status: number
  customer: string
  sortBy: string
  sortOrder: string
}

export const DEFAULT_KYP_LIST_PARAMS: ListKypsParams = {
  page: 1,
  pageSize: 10,
  search: "",
  classificationCode: "",
  status: 0,
  customer: "",
  sortBy: "updated_at",
  sortOrder: "desc",
}

export const KYP_STATUS_OPTIONS = [
  { value: KypRevisionStatus.KYP_REVISION_STATUS_DRAFT, label: "Draft" },
  { value: KypRevisionStatus.KYP_REVISION_STATUS_RELEASED, label: "Released" },
  { value: KypRevisionStatus.KYP_REVISION_STATUS_SUPERSEDED, label: "Superseded" },
]

/** Status token for StatusBadge (DRAFT / RELEASED / SUPERSEDED). */
export function kypStatusCode(s: KypRevisionStatus): string {
  switch (s) {
    case KypRevisionStatus.KYP_REVISION_STATUS_DRAFT:
      return "DRAFT"
    case KypRevisionStatus.KYP_REVISION_STATUS_RELEASED:
      return "RELEASED"
    case KypRevisionStatus.KYP_REVISION_STATUS_SUPERSEDED:
      return "SUPERSEDED"
    default:
      return ""
  }
}

export const KYP_POSITION_OPTIONS = [
  { value: KypInputPosition.KYP_INPUT_POSITION_UNSPECIFIED, label: "-" },
  { value: KypInputPosition.KYP_INPUT_POSITION_TOP, label: "TOP" },
  { value: KypInputPosition.KYP_INPUT_POSITION_BOTTOM, label: "BOTTOM" },
]

export const KYP_TWIST_OPTIONS = [
  { value: KypTwistDirection.KYP_TWIST_DIRECTION_UNSPECIFIED, label: "-" },
  { value: KypTwistDirection.KYP_TWIST_DIRECTION_S, label: "S" },
  { value: KypTwistDirection.KYP_TWIST_DIRECTION_Z, label: "Z" },
]

// ============================================================================
// Material display name (KD-04)
// ============================================================================

/**
 * Same formula as the backend `MaterialDisplayName`: "{type} {denier}/{filament} {luster} {shade}",
 * empty parts skipped. The editor shows it while typing; the server value comes back on save.
 */
export function kypMaterialDisplayName(typeLabel: string, denier: number, filament: number, luster: string, shade: string): string {
  const parts: string[] = []
  const t = typeLabel.trim()
  if (t) parts.push(t)
  if (denier > 0 && filament > 0) parts.push(`${denier}/${filament}`)
  else if (denier > 0) parts.push(String(denier))
  else if (filament > 0) parts.push(`/${filament}`)
  for (const s of [luster, shade]) {
    const v = s.trim()
    if (v) parts.push(v)
  }
  return parts.join(" ")
}

/** Type label used in the name: master name when known, else the code with "_" shown as a space (backend rule). */
export function kypMaterialTypeLabel(code: string, types: Pick<KypMaterialType, "code" | "name">[]): string {
  const name = types.find((t) => t.code === code)?.name ?? ""
  return name.trim() ? name : code.replaceAll("_", " ")
}

export function kypMaterialName(m: KypMaterialData, types: Pick<KypMaterialType, "code" | "name">[]): string {
  return kypMaterialDisplayName(kypMaterialTypeLabel(m.materialTypeCode, types), m.denier, m.filament, m.luster, m.shadeName)
}

// ============================================================================
// Editor state
// ============================================================================

/**
 * A step in the editor: machines keep code/name for display, only the id is saved.
 * `uid` is a local id that never changes while editing. Inputs from another step refer to that uid
 * (not the label), so typing, clearing or duplicating a label never breaks a reference; the payload
 * builder turns uids back into labels.
 */
export interface KypEditorStep {
  uid: string
  label: string
  processTypeCode: string
  outputText: string
  tpm: string
  twistDirection: KypTwistDirection
  notes: string
  inputs: KypStepSourceData[]
  machines: KypStepMachine[]
  params: KypStepParamData[]
  positionX: number
  positionY: number
}

export interface KypEditorState {
  header: KypHeaderData
  /** Display order = array order; groups are shown by group_no. */
  materials: KypMaterialData[]
  steps: KypEditorStep[]
  packing: KypPackingData
  notes: string
}

export function emptyKypHeader(): KypHeaderData {
  return {
    classificationCode: "",
    developmentDate: "",
    productDescription: "",
    productDescDisplay: "",
    srNo: "",
    customerCode: "",
    customerName: "",
  }
}

export function revisionToEditorState(r: KypRevision): KypEditorState {
  const h = r.header
  const sortedSteps = [...r.steps].sort((a, b) => a.sortOrder - b.sortOrder)
  const uidByLabel = new Map(sortedSteps.map((s, i) => [s.label.toUpperCase(), `u${i + 1}`]))
  return {
    header: {
      classificationCode: h?.classificationCode ?? "",
      developmentDate: h?.developmentDate ?? "",
      productDescription: h?.productDescription ?? "",
      productDescDisplay: h?.productDescDisplay ?? "",
      srNo: h?.srNo ?? "",
      customerCode: h?.customerCode ?? "",
      customerName: h?.customerName ?? "",
    },
    materials: [...r.materials]
      .sort((a, b) => a.groupNo - b.groupNo || a.sortOrder - b.sortOrder)
      .map((m) => ({
        refKey: m.refKey,
        groupNo: m.groupNo,
        materialTypeCode: m.materialTypeCode,
        suitableLine: m.suitableLine,
        denier: m.denier,
        filament: m.filament,
        luster: m.luster,
        shadeName: m.shadeName,
        crossSection: m.crossSection,
        trialCode: m.trialCode,
        itemCode: m.itemCode,
        sortOrder: m.sortOrder,
        sources: [...(m.sources ?? [])]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((x) => ({ sourceRef: x.sourceRef, ends: x.ends, sortOrder: x.sortOrder })),
        positionX: m.positionX,
        positionY: m.positionY,
      })),
    steps: sortedSteps.map((s, i) => ({
        uid: `u${i + 1}`,
        label: s.label,
        processTypeCode: s.processTypeCode,
        outputText: s.outputText,
        tpm: s.tpm,
        twistDirection: s.twistDirection,
        notes: s.notes,
        inputs: [...s.inputs]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((i) => ({
            sourceType: i.sourceType,
            sourceRef: i.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP ? (uidByLabel.get(i.sourceRef.toUpperCase()) ?? i.sourceRef) : i.sourceRef,
            position: i.position,
            ends: i.ends,
            sortOrder: i.sortOrder,
          })),
        machines: s.machines.map((m) => ({ ...m })),
        params: [...s.params]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((p) => ({ label: p.label, value: p.value, unit: p.unit, sortOrder: p.sortOrder })),
        positionX: s.positionX,
        positionY: s.positionY,
      })),
    packing: {
      finalDescription: r.packing?.finalDescription ?? "",
      packingWeightKg: r.packing?.packingWeightKg ?? "",
      positionX: r.packing?.positionX ?? 0,
      positionY: r.packing?.positionY ?? 0,
    },
    notes: r.notes ?? "",
  }
}

/** Builds the SaveRevision body: trims text, numbers every list by its position (array order = display order). */
export function buildSaveRevisionPayload(kypId: number, revNo: number, s: KypEditorState): SaveRevisionRequest {
  const h = s.header
  const labelOf = stepLabelMap(s.steps)
  const customerCode = h.customerCode.trim()
  return {
    kypId,
    revNo,
    header: {
      classificationCode: h.classificationCode.trim(),
      developmentDate: h.developmentDate.trim(),
      productDescription: h.productDescription.trim(),
      productDescDisplay: h.productDescDisplay.trim(),
      srNo: h.srNo.trim(),
      customerCode,
      // With a master code the server snapshots the master name (KD-08); send what is shown anyway.
      customerName: h.customerName.trim(),
    },
    materials: s.materials.map((m, i) => ({
      ...m,
      refKey: m.refKey.trim(),
      suitableLine: m.suitableLine.trim(),
      luster: m.luster.trim(),
      shadeName: m.shadeName.trim(),
      crossSection: m.crossSection.trim(),
      trialCode: m.trialCode.trim(),
      itemCode: m.itemCode.trim(),
      sortOrder: i,
      sources: m.sources.map((x, j) => ({ sourceRef: x.sourceRef.trim(), ends: x.ends, sortOrder: j })),
    })),
    steps: s.steps.map((st, i) => ({
      label: st.label.trim().toUpperCase(),
      processTypeCode: st.processTypeCode,
      sortOrder: i + 1,
      outputText: st.outputText.trim(),
      tpm: st.tpm.trim(),
      twistDirection: st.twistDirection,
      notes: st.notes.trim(),
      inputs: st.inputs.map((x, j) => ({
        ...x,
        sourceRef: x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP ? (labelOf.get(x.sourceRef) ?? "") : x.sourceRef,
        sortOrder: j,
      })),
      machines: st.machines.map((m) => ({ machineId: m.machineId })),
      params: st.params.map((p, j) => ({ label: p.label.trim(), value: p.value.trim(), unit: p.unit.trim(), sortOrder: j })),
      positionX: st.positionX,
      positionY: st.positionY,
    })),
    packing: {
      finalDescription: s.packing.finalDescription.trim(),
      packingWeightKg: s.packing.packingWeightKg.trim(),
      positionX: s.packing.positionX,
      positionY: s.packing.positionY,
    },
    notes: s.notes.trim(),
  }
}

// ============================================================================
// Editor operations (pure)
// ============================================================================

/** Next free material ref_key (M1, M2, ...). Ref keys are internal: users pick materials by their generated name. */
export function nextMaterialRefKey(materials: Pick<KypMaterialData, "refKey">[]): string {
  const used = new Set(materials.map((m) => m.refKey.toLowerCase()))
  let n = materials.length + 1
  while (used.has(`m${n}`)) n++
  return `M${n}`
}

/** Next free step label: A..Z, then A1, B1, ... */
export function nextStepLabel(steps: Pick<KypEditorStep, "label">[]): string {
  const used = new Set(steps.map((s) => s.label.trim().toUpperCase()))
  for (let round = 0; round < 100; round++) {
    for (let c = 65; c <= 90; c++) {
      const label = String.fromCharCode(c) + (round === 0 ? "" : String(round))
      if (!used.has(label)) return label
    }
  }
  return ""
}

export function newMaterial(materials: KypMaterialData[], groupNo: number, materialTypeCode = ""): KypMaterialData {
  return {
    refKey: nextMaterialRefKey(materials),
    groupNo,
    materialTypeCode,
    suitableLine: "",
    denier: 0,
    filament: 0,
    luster: "",
    shadeName: "",
    crossSection: "",
    trialCode: "",
    itemCode: "",
    sortOrder: 0,
    sources: [],
    positionX: 0,
    positionY: 0,
  }
}

export function newMaterialSource(): KypMaterialSourceData {
  return { sourceRef: "", ends: 1, sortOrder: 0 }
}

/** uid -> normalized label of every step. */
export function stepLabelMap(steps: Pick<KypEditorStep, "uid" | "label">[]): Map<string, string> {
  return new Map(steps.map((s) => [s.uid, s.label.trim().toUpperCase()]))
}

export function nextStepUid(steps: Pick<KypEditorStep, "uid">[]): string {
  const max = steps.reduce((m, s) => Math.max(m, Number(s.uid.slice(1)) || 0), 0)
  return `u${max + 1}`
}

export function newStep(steps: KypEditorStep[]): KypEditorStep {
  return {
    uid: nextStepUid(steps),
    label: nextStepLabel(steps),
    processTypeCode: "",
    outputText: "",
    tpm: "",
    twistDirection: KypTwistDirection.KYP_TWIST_DIRECTION_UNSPECIFIED,
    notes: "",
    inputs: [],
    machines: [],
    params: [],
    positionX: 0,
    positionY: 0,
  }
}

export function newInput(): KypStepSourceData {
  return {
    sourceType: KypSourceType.KYP_SOURCE_TYPE_UNSPECIFIED,
    sourceRef: "",
    position: KypInputPosition.KYP_INPUT_POSITION_UNSPECIFIED,
    ends: 1,
    sortOrder: 0,
  }
}

/** Inserts a material at the end of its group so groups stay contiguous. */
export function addMaterialToGroup(materials: KypMaterialData[], groupNo: number): KypMaterialData[] {
  const m = newMaterial(materials, groupNo)
  let at = materials.length
  for (let i = materials.length - 1; i >= 0; i--) {
    if (materials[i].groupNo === groupNo) {
      at = i + 1
      break
    }
  }
  return [...materials.slice(0, at), m, ...materials.slice(at)]
}

/** Renames a step. Inputs refer to the step uid, so they follow the new label automatically. */
export function renameStep(steps: KypEditorStep[], index: number, label: string): KypEditorStep[] {
  return steps.map((s, i) => (i === index ? { ...s, label: label.toUpperCase() } : s))
}

/** Removes a material and the step inputs and material sources (KD-11) that used it. */
export function removeMaterial(s: KypEditorState, index: number): KypEditorState {
  const key = s.materials[index].refKey.toLowerCase()
  return {
    ...s,
    materials: s.materials
      .filter((_, i) => i !== index)
      .map((m) => ({ ...m, sources: m.sources.filter((x) => x.sourceRef.toLowerCase() !== key) })),
    steps: s.steps.map((st) => ({
      ...st,
      inputs: st.inputs.filter((x) => !(x.sourceType === KypSourceType.KYP_SOURCE_TYPE_MATERIAL && x.sourceRef.toLowerCase() === key)),
    })),
  }
}

/** Changes a material ref_key; material sources and step inputs that point at it follow the new key. */
export function renameMaterialRefKey(s: KypEditorState, index: number, refKey: string): KypEditorState {
  const old = s.materials[index].refKey
  const oldKey = old.toLowerCase()
  const hit = (ref: string) => ref.toLowerCase() === oldKey
  return {
    ...s,
    materials: s.materials.map((m, i) => ({
      ...m,
      refKey: i === index ? refKey : m.refKey,
      sources: m.sources.map((x) => (hit(x.sourceRef) ? { ...x, sourceRef: refKey } : x)),
    })),
    steps: s.steps.map((st) => ({
      ...st,
      inputs: st.inputs.map((x) => (x.sourceType === KypSourceType.KYP_SOURCE_TYPE_MATERIAL && hit(x.sourceRef) ? { ...x, sourceRef: refKey } : x)),
    })),
  }
}

/** First cycle among material sources as ref_keys ("A -> B -> A"), or null (KD-11 graph rule). */
export function findMaterialSourceCycle(materials: Pick<KypMaterialData, "refKey" | "sources">[]): string | null {
  const byKey = new Map(materials.map((m, i) => [m.refKey.toLowerCase(), i]))
  const state = new Array<number>(materials.length).fill(0) // 0 new, 1 on path, 2 done
  const path: number[] = []
  const visit = (i: number): string | null => {
    state[i] = 1
    path.push(i)
    for (const x of materials[i].sources) {
      const j = byKey.get(x.sourceRef.toLowerCase())
      if (j === undefined) continue
      if (state[j] === 1) return [...path.slice(path.indexOf(j)), j].map((k) => materials[k].refKey).join(" -> ")
      if (state[j] === 0) {
        const c = visit(j)
        if (c) return c
      }
    }
    path.pop()
    state[i] = 2
    return null
  }
  for (let i = 0; i < materials.length; i++) {
    if (state[i] === 0) {
      const c = visit(i)
      if (c) return c
    }
  }
  return null
}

/** Removes a step and the inputs of other steps that used it. */
export function removeStep(steps: KypEditorStep[], index: number): KypEditorStep[] {
  const uid = steps[index].uid
  return steps
    .filter((_, i) => i !== index)
    .map((st) => ({
      ...st,
      inputs: st.inputs.filter((x) => !(x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP && x.sourceRef === uid)),
    }))
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list
  const out = [...list]
  const [x] = out.splice(from, 1)
  out.splice(to, 0, x)
  return out
}

/**
 * Template rows of a process type merged into the step params: existing rows keep their value,
 * template rows not yet present are appended (label match is case-insensitive).
 */
export function applyParamTemplate(params: KypStepParamData[], template: KypParamTemplate[]): KypStepParamData[] {
  const have = new Set(params.map((p) => p.label.trim().toUpperCase()))
  const added = [...template]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((t) => !have.has(t.label.trim().toUpperCase()))
    .map((t) => ({ label: t.label, value: "", unit: t.unit, sortOrder: 0 }))
  return [...params, ...added]
}

/** Picking a process type fills the template only when the step has no parameter value yet. */
export function changeProcessType(step: KypEditorStep, code: string, template: KypParamTemplate[]): KypEditorStep {
  const untouched = step.params.every((p) => !p.value.trim())
  return {
    ...step,
    processTypeCode: code,
    params: untouched ? applyParamTemplate([], template) : step.params,
  }
}

/** Source option value used by the input picker: "M:<ref_key>" or "S:<step uid>". */
export function sourceValue(x: Pick<KypStepSourceData, "sourceType" | "sourceRef">): string {
  if (!x.sourceRef) return ""
  return x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP ? `S:${x.sourceRef}` : `M:${x.sourceRef}`
}

export function parseSourceValue(v: string): Pick<KypStepSourceData, "sourceType" | "sourceRef"> {
  if (v.startsWith("S:")) return { sourceType: KypSourceType.KYP_SOURCE_TYPE_STEP, sourceRef: v.slice(2) }
  if (v.startsWith("M:")) return { sourceType: KypSourceType.KYP_SOURCE_TYPE_MATERIAL, sourceRef: v.slice(2) }
  return { sourceType: KypSourceType.KYP_SOURCE_TYPE_UNSPECIFIED, sourceRef: "" }
}

// ============================================================================
// Client-side validation (subset of PRD F3.4; the server checks cycles and the single final step)
// ============================================================================

export function validateKypEditor(s: KypEditorState): string | null {
  const h = s.header
  if (h.developmentDate && !DATE_PATTERN.test(h.developmentDate)) return "Development date must be YYYY-MM-DD"
  if (s.materials.length > KYP_MAX_MATERIALS) return `At most ${KYP_MAX_MATERIALS} materials`
  if (s.steps.length > KYP_MAX_STEPS) return `At most ${KYP_MAX_STEPS} processes`
  const keys = new Set<string>()
  for (const [i, m] of s.materials.entries()) {
    const n = `Material ${i + 1}`
    if (!m.materialTypeCode) return `${n}: select a material type`
    if (m.groupNo < 1 || m.groupNo > KYP_MAX_GROUP_NO) return `${n}: group must be 1..${KYP_MAX_GROUP_NO}`
    for (const [f, v] of [["denier", m.denier], ["filament", m.filament]] as const) {
      if (!Number.isInteger(v) || v < 0 || v > KYP_MAX_DENIER) return `${n}: ${f} must be a whole number 0..${KYP_MAX_DENIER}`
    }
    keys.add(m.refKey.toLowerCase())
  }
  for (const [i, m] of s.materials.entries()) {
    const n = `Material ${i + 1}`
    if (m.sources.length > KYP_MAX_MATERIAL_SOURCES) return `${n}: at most ${KYP_MAX_MATERIAL_SOURCES} sources`
    const seen = new Set<string>()
    for (const [j, x] of m.sources.entries()) {
      const k = x.sourceRef.toLowerCase()
      if (!k) return `${n}: source ${j + 1} has no material`
      if (!keys.has(k)) return `${n}: source ${j + 1} refers to a removed material`
      if (k === m.refKey.toLowerCase()) return `${n}: a material cannot be its own source`
      if (seen.has(k)) return `${n}: the same source material is used twice`
      seen.add(k)
      if (!Number.isInteger(x.ends) || x.ends < 1 || x.ends > KYP_MAX_ENDS) return `${n}: source ends must be 1..${KYP_MAX_ENDS}`
    }
  }
  const cycle = findMaterialSourceCycle(s.materials)
  if (cycle) return `Material sources form a cycle: ${cycle}`
  if ([...h.customerName.trim()].length > KYP_MAX_CUSTOMER_NAME_LEN) return `Customer name must be at most ${KYP_MAX_CUSTOMER_NAME_LEN} characters`
  const labels = new Set<string>()
  const uids = new Set(s.steps.map((st) => st.uid))
  for (const st of s.steps) {
    const l = st.label.trim().toUpperCase()
    if (!LABEL_PATTERN.test(l) || l.length > KYP_MAX_STEP_LABEL_LEN) {
      return `Process label "${st.label}" must start with a letter and contain only A-Z and 0-9 (max ${KYP_MAX_STEP_LABEL_LEN})`
    }
    if (labels.has(l)) return `Process label "${l}" is used twice`
    labels.add(l)
  }
  for (const st of s.steps) {
    const p = `Process ${st.label.trim().toUpperCase()}`
    if (!st.processTypeCode) return `${p}: select a process type`
    if (st.tpm.trim() && !TPM_PATTERN.test(st.tpm.trim())) return `${p}: TPM must be a number with at most 4 decimals`
    if (st.inputs.length > KYP_MAX_STEP_INPUTS) return `${p}: at most ${KYP_MAX_STEP_INPUTS} inputs`
    if (st.machines.length > KYP_MAX_STEP_MACHINES) return `${p}: at most ${KYP_MAX_STEP_MACHINES} machines`
    if (st.params.length > KYP_MAX_STEP_PARAMS) return `${p}: at most ${KYP_MAX_STEP_PARAMS} parameters`
    for (const [j, x] of st.inputs.entries()) {
      if (!x.sourceRef) return `${p}: input ${j + 1} has no source`
      const known = x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP ? uids.has(x.sourceRef) : keys.has(x.sourceRef.toLowerCase())
      if (!known) return `${p}: input ${j + 1} refers to a removed material or process`
      if (x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP && x.sourceRef === st.uid) {
        return `${p}: a process cannot use its own output`
      }
      if (!Number.isInteger(x.ends) || x.ends < 1 || x.ends > KYP_MAX_ENDS) return `${p}: ends must be 1..${KYP_MAX_ENDS}`
    }
    for (const [j, prm] of st.params.entries()) {
      if (!prm.label.trim()) return `${p}: parameter ${j + 1} needs a label`
    }
  }
  const kg = s.packing.packingWeightKg.trim()
  if (kg && !WEIGHT_PATTERN.test(kg)) return "Packing weight must be a number with at most 3 decimals"
  return null
}

// ============================================================================
// Error messages
// ============================================================================

/**
 * Turns a backend error into a message for the user. The customer case is spelled out because save
 * rejects an inactive or unknown master customer (KD-08) and the raw message reads "unknown master reference".
 */
export function kypErrorMessage(e: unknown, fallback = "Request failed"): string {
  const msg = e instanceof Error ? e.message : ""
  const status = e instanceof ApiError ? e.statusCode : 0
  const cust = /customer "([^"]*)" is (inactive|not found)|customer "([^"]*)" not found/.exec(msg)
  if (cust) {
    const code = cust[1] || cust[3]
    const why = msg.includes("inactive") ? "is inactive" : "is not in the customer master"
    return `Customer ${code} ${why}. Pick an active customer or type the name as free text.`
  }
  if (msg.includes("already has a draft revision")) return "This KYP already has a DRAFT revision. Open it instead of creating a new one."
  if (msg.includes("only a DRAFT revision can be changed")) return "This revision is no longer a DRAFT (released or removed). Reload the page."
  if (msg.includes("no process step")) return "Add at least one process before releasing."
  if (msg.includes("kyp name already exists")) return "A KYP with this name already exists."
  if (status === 409 && !msg) return "The KYP changed in the meantime. Reload the page."
  const details = e instanceof ApiError ? e.validationErrors.map((v) => (v.field ? `${v.field}: ${v.message}` : v.message)).filter(Boolean) : []
  if (details.length > 0) return `${msg || fallback}: ${details.join("; ")}`
  return msg || fallback
}
