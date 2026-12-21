// KYP flow chart graph model (PRD F4): nodes and edges built from the editor state, without React.
// Edge label = ends per creel ("X3") and the cabling position ("TOP"/"BOTTOM"); an input of one end without a
// position has no label. Two inputs between the same pair (BELMONT cabling takes A on TOP and BOTTOM) are drawn
// as one edge with both entries in its label, so lines never lie on top of each other.

import {
  KypInputPosition,
  KypSourceType,
  KypTwistDirection,
  kypMaterialName,
  type KypEditorState,
  type KypEditorStep,
  type KypStepSourceData,
} from "@/types/finance/kyp"
import type { KypMaterialType, KypProcessType } from "@/types/generated/finance/v1/kyp_master"
import { PACKING_NODE_ID, bestWrap, isUnpositioned, materialNodeId, resolveFlowPositions, stepNodeId, validInputs, type FlowBox } from "./kyp-flow-layout"
import { routeKypEdges, type EdgeRoute, type RouteOptions } from "./kyp-flow-route"

export interface KypFlowNodeData {
  kind: "material" | "step" | "packing"
  /** Small caption: "RAW MATERIAL-1", process label or "PACKING". */
  tag: string
  title: string
  /** Material: item/trial code. Process: the output text, left out when a line above already says the same. Packing: weight. */
  detail: string
  /** Process only (K017): the narrative lines "TOP : x", "+", "BOTTOM : y", `FINAL-210 TPM "S"`, in drawing order. */
  lines?: string[]
  [key: string]: unknown
}

export interface KypFlowNode {
  id: string
  type: "kyp"
  position: { x: number; y: number }
  data: KypFlowNodeData
  width: number
  height: number
}

export interface KypFlowEdge {
  id: string
  source: string
  target: string
  label?: string
}

export function inputLabel(x: Pick<KypStepSourceData, "ends" | "position">): string {
  const pos = x.position === KypInputPosition.KYP_INPUT_POSITION_TOP ? "TOP" : x.position === KypInputPosition.KYP_INPUT_POSITION_BOTTOM ? "BOTTOM" : ""
  const ends = x.ends > 1 ? `X${x.ends}` : ""
  return [pos, ends].filter(Boolean).join(" ")
}

const POSITION_ORDER = [KypInputPosition.KYP_INPUT_POSITION_TOP, KypInputPosition.KYP_INPUT_POSITION_BOTTOM]

/** `FINAL-210 TPM "S"` from the TPM and the twist direction; "" when there is no TPM (the line is skipped). */
export function finalLine(st: Pick<KypEditorStep, "tpm" | "twistDirection">): string {
  const tpm = st.tpm.trim()
  if (!tpm) return ""
  const dir = st.twistDirection === KypTwistDirection.KYP_TWIST_DIRECTION_S ? "S" : st.twistDirection === KypTwistDirection.KYP_TWIST_DIRECTION_Z ? "Z" : ""
  return `FINAL-${tpm} TPM${dir ? ` "${dir}"` : ""}`
}

const same = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase()

/**
 * Narrative of a process node like the legacy sheet (K017): one line per input (TOP first, then BOTTOM, then
 * inputs without a position), "+" between inputs, then the FINAL line. A source is a material name or the output
 * text of the source process (its type name when that has no output text).
 */
export function stepNarrative(
  st: KypEditorStep,
  names: Map<string, string>,
  matRefs: Set<string>,
  stepUids: Set<string>,
): { lines: string[]; detail: string } {
  const rank = (p: KypInputPosition) => (POSITION_ORDER.indexOf(p) === -1 ? POSITION_ORDER.length : POSITION_ORDER.indexOf(p))
  const inputs = validInputs(st, matRefs, stepUids)
    .map((x, i) => ({ x, i }))
    .sort((a, b) => rank(a.x.position) - rank(b.x.position) || a.i - b.i)
    .map(({ x }) => {
      const src = x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP ? names.get(stepNodeId(x.sourceRef)) : names.get(materialNodeId(x.sourceRef))
      const name = src || x.sourceRef
      const pos = x.position === KypInputPosition.KYP_INPUT_POSITION_TOP ? "TOP" : x.position === KypInputPosition.KYP_INPUT_POSITION_BOTTOM ? "BOTTOM" : ""
      return { name, text: pos ? `${pos} : ${name}` : name }
    })
  const lines: string[] = []
  inputs.forEach((x, i) => {
    if (i > 0) lines.push("+")
    lines.push(x.text)
  })
  const fin = finalLine(st)
  if (fin) lines.push(fin)
  const out = st.outputText.trim()
  const dup = lines.some((l) => same(l, out)) || inputs.some((x) => same(x.name, out))
  return { lines, detail: dup ? "" : out }
}

export interface BuildFlowOptions {
  materialTypes: KypMaterialType[]
  processTypes: KypProcessType[]
  /** Server-generated material names by ref_key (used when the revision is read-only). */
  serverNames?: Map<string, string>
  /**
   * Print only (K018): lay a never-positioned chart out in rows that fit a page of this size (same unit as the layout).
   * A chart with saved positions keeps them (F4.3).
   */
  wrap?: { pageW: number; pageH: number }
}

export function buildKypFlow(
  s: Pick<KypEditorState, "materials" | "steps" | "packing">,
  opt: BuildFlowOptions,
): { nodes: KypFlowNode[]; edges: KypFlowEdge[]; boxes: FlowBox[]; routes: Map<string, EdgeRoute> } {
  let { boxes, positions } = resolveFlowPositions(s)
  let routeOpt: RouteOptions | undefined
  if (opt.wrap) {
    const all = [...s.materials, ...s.steps, s.packing]
    if (all.every(isUnpositioned)) {
      const w = bestWrap(boxes, opt.wrap.pageW, opt.wrap.pageH)
      boxes = w.boxes
      positions = Object.fromEntries(w.boxes.map((b) => [b.id, { x: b.x, y: b.y }]))
      routeOpt = { rowOf: w.rows, bandTop: w.gutters, bandH: w.laneH }
    }
  }
  const data = new Map<string, KypFlowNodeData>()
  for (const m of s.materials) {
    data.set(materialNodeId(m.refKey), {
      kind: "material",
      tag: `RAW MATERIAL-${m.groupNo}`,
      title: opt.serverNames?.get(m.refKey) || kypMaterialName(m, opt.materialTypes) || m.refKey,
      detail: [m.itemCode, m.trialCode].filter(Boolean).join(" · "),
    })
  }
  // Source names for the narrative: a material's name, a process' output text (its type name without one).
  const names = new Map<string, string>()
  for (const m of s.materials) names.set(materialNodeId(m.refKey), data.get(materialNodeId(m.refKey))!.title)
  const stepTitle = (st: KypEditorStep) => {
    const type = opt.processTypes.find((p) => p.code === st.processTypeCode)
    return type?.name || st.processTypeCode.replaceAll("_", " ") || "(process type)"
  }
  for (const st of s.steps) names.set(stepNodeId(st.uid), st.outputText.trim() || `${stepTitle(st)} ${st.label.trim().toUpperCase()}`.trim())
  const matRefs = new Set(s.materials.map((m) => m.refKey.toLowerCase()))
  const stepUids = new Set(s.steps.map((st) => st.uid))
  for (const st of s.steps) {
    const { lines, detail } = stepNarrative(st, names, matRefs, stepUids)
    data.set(stepNodeId(st.uid), {
      kind: "step",
      tag: st.label.trim().toUpperCase() || "?",
      title: stepTitle(st),
      detail,
      lines,
    })
  }
  const kg = s.packing.packingWeightKg.trim()
  data.set(PACKING_NODE_ID, {
    kind: "packing",
    tag: "PACKING",
    title: s.packing.finalDescription.trim() || "FINAL",
    detail: kg ? `${kg} KG` : "",
  })

  const nodes: KypFlowNode[] = boxes.map((b) => ({
    id: b.id,
    type: "kyp",
    position: positions[b.id],
    data: data.get(b.id)!,
    width: b.w,
    height: b.h,
  }))

  const matIds = new Set(s.materials.map((m) => materialNodeId(m.refKey)))
  const stepIds = new Set(s.steps.map((st) => stepNodeId(st.uid)))
  const edges: KypFlowEdge[] = []
  // KD-11: a material made from other materials (ATY from POY): one line per source, labelled "X{ends}" like an input line.
  for (const m of s.materials) {
    const target = materialNodeId(m.refKey)
    const seen = new Set<string>()
    for (const x of [...(m.sources ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)) {
      const source = materialNodeId(x.sourceRef)
      if (source === target || !matIds.has(source) || seen.has(source)) continue
      seen.add(source)
      edges.push({ id: `e:${source}>${target}`, source, target, label: x.ends > 1 ? `X${x.ends}` : undefined })
    }
  }
  for (const st of s.steps) {
    const target = stepNodeId(st.uid)
    const bySource = new Map<string, string[]>()
    for (const x of st.inputs) {
      const source = x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP ? stepNodeId(x.sourceRef) : materialNodeId(x.sourceRef)
      const ok = x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP ? stepIds.has(source) && source !== target : matIds.has(source)
      if (!ok) continue
      const parts = bySource.get(source) ?? []
      const l = inputLabel(x)
      if (l) parts.push(l)
      bySource.set(source, parts)
    }
    for (const [source, parts] of bySource) {
      edges.push({ id: `e:${source}>${target}`, source, target, label: parts.length ? parts.join(" + ") : undefined })
    }
  }
  // The packing takes every process nobody else uses.
  for (const st of s.steps) {
    const id = stepNodeId(st.uid)
    if (!s.steps.some((o) => o.uid !== st.uid && o.inputs.some((x) => x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP && x.sourceRef === st.uid))) {
      edges.push({ id: `e:${id}>${PACKING_NODE_ID}`, source: id, target: PACKING_NODE_ID })
    }
  }
  // K018: where every line runs (a line that jumps over a layer goes around the nodes in between).
  const routes = routeKypEdges(new Map(nodes.map((n) => [n.id, { x: n.position.x, y: n.position.y, w: n.width, h: n.height }])), edges, routeOpt)
  return { nodes, edges, boxes, routes }
}
