// KYP flow chart layout (PRD F4, KD-05). Pure functions, no React: the chart component and the tests share them.
//
// The graph is laid out left to right in layers: raw materials without a source in layer 0, a material made from
// other materials (KD-11, ATY from POY) one layer after its deepest source, every process one layer after its
// deepest input process (longest path) behind the last material layer, the packing node after the last process. Inside a layer the order
// follows the editor order, then one barycenter pass keeps the crossings low. Node sizes are fixed (the chart
// renders each node inside its box), so the boxes laid out here never overlap.
//
// Positions: all (0,0) = not positioned yet (the backend saves 0 when a revision never got positions, K004).
// The auto layout starts at (ORIGIN_X, ORIGIN_Y), so it never produces (0,0) and a saved layout is never
// mistaken for an unpositioned one.

import { KypSourceType, type KypEditorState, type KypEditorStep, type KypMaterialData } from "@/types/finance/kyp"

export type KypFlowKind = "material" | "step" | "packing"

export const FLOW_SIZE: Record<KypFlowKind, { w: number; h: number }> = {
  material: { w: 210, h: 64 },
  // `h` of a process is the minimum: its real height grows with the number of text lines (stepNodeHeight).
  step: { w: 300, h: 64 },
  packing: { w: 210, h: 72 },
}
/** Process node: the tag/title block, one text line (inputs, "+", FINAL, output) and the padding below. */
export const STEP_HEAD_H = 50
export const STEP_LINE_H = 14
export const FLOW_GAP_X = 110
export const FLOW_GAP_Y = 28
/** Extra space between two material groups (RAW MATERIAL-1, -2, ...). */
export const FLOW_GROUP_GAP = 24
export const FLOW_ORIGIN_X = 40
export const FLOW_ORIGIN_Y = 40

export const PACKING_NODE_ID = "packing"
export const materialNodeId = (refKey: string) => `m:${refKey.toLowerCase()}`
export const stepNodeId = (uid: string) => `s:${uid}`

export interface FlowBox {
  id: string
  kind: KypFlowKind
  layer: number
  x: number
  y: number
  w: number
  h: number
}

export type FlowPositions = Record<string, { x: number; y: number }>

/** Whether the FINAL line ("FINAL-210 TPM "S"") is shown: only when the step has a TPM. */
export const hasFinalLine = (step: Pick<KypEditorStep, "tpm">) => step.tpm.trim() !== ""

/** Inputs of a step that are drawn: the source exists and a process is not its own input. */
export function validInputs(step: KypEditorStep, matRefs: Set<string>, stepUids: Set<string>) {
  return step.inputs.filter((x) =>
    x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP
      ? stepUids.has(x.sourceRef) && x.sourceRef !== step.uid
      : matRefs.has(x.sourceRef.toLowerCase()),
  )
}

/**
 * Text lines of a process node (K017): every valid input, a "+" between two inputs, the FINAL line and the output
 * text. The output text is counted even when it is later left out as a duplicate, so the layout needs no names.
 */
export function stepLineCount(step: KypEditorStep, matRefs: Set<string>, stepUids: Set<string>): number {
  const n = validInputs(step, matRefs, stepUids).length
  return (n > 0 ? 2 * n - 1 : 0) + (hasFinalLine(step) ? 1 : 0) + (step.outputText.trim() ? 1 : 0)
}

export const stepNodeHeight = (lines: number) => Math.max(FLOW_SIZE.step.h, STEP_HEAD_H + lines * STEP_LINE_H)

/** Process uids that a step takes as input (other processes only, known, not itself). */
function stepPreds(step: KypEditorStep, known: Set<string>): string[] {
  const out: string[] = []
  for (const x of step.inputs) {
    if (x.sourceType !== KypSourceType.KYP_SOURCE_TYPE_STEP) continue
    if (x.sourceRef === step.uid || !known.has(x.sourceRef) || out.includes(x.sourceRef)) continue
    out.push(x.sourceRef)
  }
  return out
}

/** Layer of every step: 1 + deepest input process (1 when it only uses materials). A cycle (the server rejects it on save) is cut at the back edge. */
export function stepLayers(steps: KypEditorStep[]): Map<string, number> {
  const known = new Set(steps.map((s) => s.uid))
  const byUid = new Map(steps.map((s) => [s.uid, s]))
  const layer = new Map<string, number>()
  const visiting = new Set<string>()
  const visit = (uid: string): number => {
    const done = layer.get(uid)
    if (done !== undefined) return done
    if (visiting.has(uid)) return 0
    visiting.add(uid)
    let max = 0
    for (const p of stepPreds(byUid.get(uid)!, known)) max = Math.max(max, visit(p))
    visiting.delete(uid)
    layer.set(uid, max + 1)
    return max + 1
  }
  for (const s of steps) visit(s.uid)
  return layer
}

/** Source materials of a material (KD-11) that exist in the revision, as lower-case ref_keys; itself and unknown refs are skipped. */
export function materialSourceRefs(m: Pick<KypMaterialData, "refKey" | "sources">, known: Set<string>): string[] {
  const out: string[] = []
  for (const x of m.sources ?? []) {
    const k = x.sourceRef.toLowerCase()
    if (k === m.refKey.toLowerCase() || !known.has(k) || out.includes(k)) continue
    out.push(k)
  }
  return out
}

/** Layer of every material by lower-case ref_key: 0 without a source, else 1 + deepest source. A cycle (the server rejects it) is cut at the back edge. */
export function materialLayers(materials: Pick<KypMaterialData, "refKey" | "sources">[]): Map<string, number> {
  const known = new Set(materials.map((m) => m.refKey.toLowerCase()))
  const byKey = new Map(materials.map((m) => [m.refKey.toLowerCase(), m]))
  const layer = new Map<string, number>()
  const visiting = new Set<string>()
  const visit = (key: string): number => {
    const done = layer.get(key)
    if (done !== undefined) return done
    if (visiting.has(key)) return -1
    visiting.add(key)
    let max = -1
    for (const p of materialSourceRefs(byKey.get(key)!, known)) max = Math.max(max, visit(p))
    visiting.delete(key)
    layer.set(key, max + 1)
    return max + 1
  }
  for (const k of known) visit(k)
  return layer
}

/** Boxes of every node in auto-layout positions. Order of the result: layer by layer, top to bottom. */
export function layoutKypFlow(materials: KypMaterialData[], steps: KypEditorStep[]): FlowBox[] {
  const stepLayer = stepLayers(steps)
  const matLayer = materialLayers(materials)
  // Processes start behind the last material layer (0 without material sources, so such a chart is unchanged).
  const matDepth = Math.max(0, ...matLayer.values())
  const layers = new Map([...stepLayer].map(([uid, l]) => [uid, l + matDepth]))
  const known = new Set(steps.map((s) => s.uid))
  const maxStepLayer = steps.reduce((m, s) => Math.max(m, layers.get(s.uid) ?? 1), matDepth)
  const packingLayer = maxStepLayer + 1

  // Columns hold node ids; `preds` are the node ids feeding a node.
  const cols: string[][] = Array.from({ length: packingLayer + 1 }, () => [])
  const preds = new Map<string, string[]>()
  const kindOf = new Map<string, KypFlowKind>()
  const groupOf = new Map<string, number>()
  const heightOf = new Map<string, number>()
  const matRefs = new Set(materials.map((m) => m.refKey.toLowerCase()))
  const matIds = new Map(materials.map((m) => [m.refKey.toLowerCase(), materialNodeId(m.refKey)]))

  for (const m of materials) {
    const id = materialNodeId(m.refKey)
    cols[matLayer.get(m.refKey.toLowerCase()) ?? 0].push(id)
    kindOf.set(id, "material")
    const src = materialSourceRefs(m, matRefs).map((k) => matIds.get(k)!)
    if (src.length) preds.set(id, src)
    heightOf.set(id, FLOW_SIZE.material.h)
    groupOf.set(id, m.groupNo)
  }
  const consumed = new Set<string>()
  for (const s of steps) {
    const id = stepNodeId(s.uid)
    cols[layers.get(s.uid) ?? 1].push(id)
    kindOf.set(id, "step")
    heightOf.set(id, stepNodeHeight(stepLineCount(s, matRefs, known)))
    const p: string[] = []
    for (const x of s.inputs) {
      if (x.sourceType === KypSourceType.KYP_SOURCE_TYPE_STEP) {
        if (x.sourceRef !== s.uid && known.has(x.sourceRef)) {
          p.push(stepNodeId(x.sourceRef))
          consumed.add(x.sourceRef)
        }
      } else {
        const mid = matIds.get(x.sourceRef.toLowerCase())
        if (mid) p.push(mid)
      }
    }
    preds.set(id, p)
  }
  cols[packingLayer].push(PACKING_NODE_ID)
  kindOf.set(PACKING_NODE_ID, "packing")
  heightOf.set(PACKING_NODE_ID, FLOW_SIZE.packing.h)
  // The packing takes every process that no other process uses (exactly one on a valid KYP).
  preds.set(PACKING_NODE_ID, steps.filter((s) => !consumed.has(s.uid)).map((s) => stepNodeId(s.uid)))

  // One forward barycenter pass: a node moves towards the mean rank of its inputs. Ties keep the editor order.
  const rank = new Map<string, number>()
  const rankColumn = (col: string[]) => col.forEach((id, i) => rank.set(id, (i + 0.5) / col.length))
  rankColumn(cols[0])
  for (let l = 1; l < cols.length; l++) {
    const col = cols[l]
    const bary = new Map<string, number>()
    col.forEach((id, i) => {
      const p = (preds.get(id) ?? []).map((q) => rank.get(q)).filter((r): r is number => r !== undefined)
      bary.set(id, p.length ? p.reduce((a, b) => a + b, 0) / p.length : (i + 0.5) / col.length)
    })
    const order = new Map(col.map((id, i) => [id, i]))
    col.sort((a, b) => bary.get(a)! - bary.get(b)! || order.get(a)! - order.get(b)!)
    rankColumn(col)
  }

  // Coordinates: columns left to right, nodes stacked top to bottom, every column centred on the tallest one.
  const colHeight = cols.map((col) =>
    col.reduce((h, id, i) => {
      const gap = i === 0 ? 0 : FLOW_GAP_Y + (kindOf.get(id) === "material" && groupOf.get(id) !== groupOf.get(col[i - 1]) ? FLOW_GROUP_GAP : 0)
      return h + gap + heightOf.get(id)!
    }, 0),
  )
  const tallest = Math.max(...colHeight)
  const out: FlowBox[] = []
  let x = FLOW_ORIGIN_X
  cols.forEach((col, layer) => {
    const width = Math.max(...col.map((id) => FLOW_SIZE[kindOf.get(id)!].w))
    let y = FLOW_ORIGIN_Y + (tallest - colHeight[layer]) / 2
    col.forEach((id, i) => {
      const kind = kindOf.get(id)!
      if (i > 0) y += FLOW_GAP_Y + (kind === "material" && groupOf.get(id) !== groupOf.get(col[i - 1]) ? FLOW_GROUP_GAP : 0)
      const w = FLOW_SIZE[kind].w
      const h = heightOf.get(id)!
      out.push({ id, kind, layer, x, y: Math.round(y), w, h })
      y += h
    })
    x += width + FLOW_GAP_X
  })
  return out
}

/** A node counts as not positioned when both coordinates are 0 (the backend default). */
export const isUnpositioned = (p: { positionX: number; positionY: number }) => p.positionX === 0 && p.positionY === 0

/**
 * Position of every node to show: the saved one, or the auto-layout one for nodes still at (0,0).
 * When every node is unpositioned the whole chart is the auto layout.
 */
export function resolveFlowPositions(s: Pick<KypEditorState, "materials" | "steps" | "packing">): { boxes: FlowBox[]; positions: FlowPositions } {
  const boxes = layoutKypFlow(s.materials, s.steps)
  const saved = new Map<string, { positionX: number; positionY: number }>()
  for (const m of s.materials) saved.set(materialNodeId(m.refKey), m)
  for (const st of s.steps) saved.set(stepNodeId(st.uid), st)
  saved.set(PACKING_NODE_ID, s.packing)
  const positions: FlowPositions = {}
  const resolved = boxes.map((b) => {
    const p = saved.get(b.id)
    const use = p && !isUnpositioned(p)
    const pos = use ? { x: p.positionX, y: p.positionY } : { x: b.x, y: b.y }
    positions[b.id] = pos
    return { ...b, ...pos }
  })
  return { boxes: resolved, positions }
}

/** A dragged node saved at exactly (0,0) would read as "not positioned" later: nudge it one pixel. */
export function normalizeDraggedPosition(x: number, y: number): { x: number; y: number } {
  const rx = Math.round(x)
  const ry = Math.round(y)
  return rx === 0 && ry === 0 ? { x: 1, y: 0 } : { x: rx, y: ry }
}

/** Writes node positions back into the editor state (ids that match no node are ignored). */
export function applyFlowPositions<S extends Pick<KypEditorState, "materials" | "steps" | "packing">>(s: S, pos: FlowPositions): S {
  const norm = (id: string, cur: { positionX: number; positionY: number }) => {
    const p = pos[id]
    if (!p) return cur
    const n = normalizeDraggedPosition(p.x, p.y)
    return n.x === cur.positionX && n.y === cur.positionY ? cur : { ...cur, positionX: n.x, positionY: n.y }
  }
  return {
    ...s,
    materials: s.materials.map((m) => norm(materialNodeId(m.refKey), m)),
    steps: s.steps.map((st) => norm(stepNodeId(st.uid), st)),
    packing: norm(PACKING_NODE_ID, s.packing),
  }
}

/** Positions of the full auto layout ("rapikan otomatis"). */
export function autoArrangePositions(materials: KypMaterialData[], steps: KypEditorStep[]): FlowPositions {
  const out: FlowPositions = {}
  for (const b of layoutKypFlow(materials, steps)) out[b.id] = { x: b.x, y: b.y }
  return out
}

/**
 * Applies a (partial) set of new positions. The first time any node is positioned, every node still at (0,0)
 * is frozen at its auto-layout position too, so one dragged node never overlaps the nodes that were only placed
 * by the layout. Nodes added later start at (0,0) and are placed by the layout until they are moved.
 */
export function applyFlowMove<S extends Pick<KypEditorState, "materials" | "steps" | "packing">>(s: S, moved: FlowPositions): S {
  const { positions } = resolveFlowPositions(s)
  return applyFlowPositions(s, { ...positions, ...moved })
}

// ---- Wrapped layout for print (K018) -------------------------------------------------------------------------
// A long chain (VELOURA: 12 layers, 4700 px wide) would be drawn at ~0.2 of its size on one page width, too small to
// read. For print the layers are cut into rows of `perRow` layers, stacked top to bottom, so the chart fills the page.
// Columns share one pitch in every row, so the gap between two columns is a free corridor for lines that change row.

export const WRAP_COL_W = FLOW_SIZE.step.w
export const WRAP_PITCH = WRAP_COL_W + FLOW_GAP_X
/** Free space between two rows: the lanes of the lines that change row run here. */
export const WRAP_ROW_GAP = 76

export interface WrappedLayout {
  boxes: FlowBox[]
  /** Row of every node id. */
  rows: Map<string, number>
  /** `lanes[r]` = y of the top of the free band above row r (r >= 1), `laneH` its height. */
  gutters: number[]
  laneH: number
  width: number
  height: number
  perRow: number
}

/** Re-places auto-layout boxes in rows of `perRow` layers. */
export function wrapFlowLayout(boxes: FlowBox[], perRow: number): WrappedLayout {
  const layers = Math.max(...boxes.map((b) => b.layer)) + 1
  const k = Math.max(1, Math.min(perRow, layers))
  const byLayer = Array.from({ length: layers }, () => [] as FlowBox[])
  for (const b of boxes) byLayer[b.layer].push(b)
  const nRows = Math.ceil(layers / k)
  const rowH: number[] = []
  const colSpan = byLayer.map((col) => (col.length ? { top: Math.min(...col.map((b) => b.y)), bottom: Math.max(...col.map((b) => b.y + b.h)) } : { top: 0, bottom: 0 }))
  for (let r = 0; r < nRows; r++) {
    const cols = colSpan.slice(r * k, r * k + k)
    rowH.push(Math.max(...cols.map((c) => c.bottom - c.top)))
  }
  const rows = new Map<string, number>()
  const gutters: number[] = [0]
  const out: FlowBox[] = []
  let y0 = FLOW_ORIGIN_Y
  for (let r = 0; r < nRows; r++) {
    if (r > 0) gutters.push(y0 - WRAP_ROW_GAP)
    for (let c = 0; c < k; c++) {
      const layer = r * k + c
      if (layer >= layers) break
      const span = colSpan[layer]
      const off = y0 + (rowH[r] - (span.bottom - span.top)) / 2 - span.top
      for (const b of byLayer[layer]) {
        rows.set(b.id, r)
        out.push({ ...b, x: FLOW_ORIGIN_X + c * WRAP_PITCH, y: Math.round(b.y + off) })
      }
    }
    y0 += rowH[r] + WRAP_ROW_GAP
  }
  const width = FLOW_ORIGIN_X * 2 + (k - 1) * WRAP_PITCH + WRAP_COL_W
  const height = y0 - WRAP_ROW_GAP + FLOW_ORIGIN_Y
  return { boxes: out, rows, gutters, laneH: WRAP_ROW_GAP, width, height, perRow: k }
}

/** Best `perRow` for a page of `pageW` x `pageH` (same unit as the layout): the largest drawing scale wins, fewer rows on a tie. */
export function bestWrap(boxes: FlowBox[], pageW: number, pageH: number): WrappedLayout {
  const layers = Math.max(...boxes.map((b) => b.layer)) + 1
  let best: { w: WrappedLayout; scale: number } | undefined
  for (let k = 1; k <= layers; k++) {
    const w = wrapFlowLayout(boxes, k)
    const scale = Math.min(pageW / w.width, pageH / w.height)
    if (!best || scale > best.scale + 0.005) best = { w, scale }
  }
  return best!.w
}
