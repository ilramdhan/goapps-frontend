// Static (non-interactive) flow chart for the KYP print page (K009): inline SVG drawn from the same graph and
// layout as the K008 chart (buildKypFlow / resolveFlowPositions), so saved node positions carry over.
// No React hooks and no browser APIs: it renders the same on the server, in a test and on paper.

import { buildKypFlow } from "../flow/kyp-flow-graph"
import { materialNodeId } from "../flow/kyp-flow-layout"
import type { KypEditorState } from "@/types/finance/kyp"
import type { KypMaterialType, KypProcessType } from "@/types/generated/finance/v1/kyp_master"

const PAD = 36
/** Node colours (K018): tinted fills for the colour print, a dark outline + shape per kind so a black-and-white copy still reads. */
const TONE = {
  material: { fill: "#fdf0d0", stroke: "#8a5a00" },
  step: { fill: "#e3edfb", stroke: "#1e4a8f" },
  packing: { fill: "#dcf3e4", stroke: "#1b6b3a" },
} as const
const FONT = 10
const CHAR_W = 5.6

/** Greedy word wrap to at most `lines` lines of `max` characters; the last line ends with "…" when text is cut. */
export function wrapText(text: string, max: number, lines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const out: string[] = []
  let cur = ""
  let i = 0
  for (; i < words.length; i++) {
    const w = words[i]
    const next = cur ? `${cur} ${w}` : w
    if (next.length <= max || !cur) {
      cur = next
      continue
    }
    out.push(cur)
    cur = w
    if (out.length === lines) break
  }
  if (out.length < lines && cur) {
    out.push(cur)
    i = words.length
  }
  const cut = out.slice(0, lines).map((l) => (l.length > max ? `${l.slice(0, max - 1)}…` : l))
  if (i < words.length && cut.length > 0) {
    const last = cut[cut.length - 1]
    cut[cut.length - 1] = last.length >= max ? `${last.slice(0, max - 1)}…` : `${last}…`
  }
  return cut
}

/** viewBox of the chart: every node, tag circle, route point and label, plus padding. */
function flowBounds(flow: ReturnType<typeof buildKypFlow>) {
  const routePts = [...flow.routes.values()].flatMap((r) => r.points)
  const minX = Math.min(...flow.nodes.map((n) => n.position.x), ...routePts.map((p) => p.x)) - PAD
  const minY = Math.min(...flow.nodes.map((n) => n.position.y - 24), ...routePts.map((p) => p.y - 14)) - PAD / 2
  const maxX = Math.max(...flow.nodes.map((n) => n.position.x + n.width), ...routePts.map((p) => p.x)) + PAD
  const maxY = Math.max(...flow.nodes.map((n) => n.position.y + n.height), ...routePts.map((p) => p.y + 14)) + PAD / 2
  return { minX, minY, w: maxX - minX, h: maxY - minY }
}

/** Width of the printable area of the sheet (A4 landscape 297 mm minus 8 mm margins) in CSS px. */
export const PRINT_CONTENT_PX = ((297 - 16) / 25.4) * 96
/**
 * The chart moves to its own page (K018) when it would be drawn at less than this fraction of its natural size on one
 * page width. Measured on the real KYPs: VELOURA 0.23, SPARTA 0.19, BELMONT 0.21 (10-14 processes, always >= 8) against
 * STAGE 0.40 and HELIOS-2 0.47 (6-7 processes).
 */
export const FLOW_OWN_PAGE_SCALE = 0.3

/** Drawing area of the chart page in layout px: A4 landscape minus margins (281 x 194 mm) minus the title bar (170 mm drawing height). */
export const FLOW_PAGE = { pageW: PRINT_CONTENT_PX, pageH: (170 / 25.4) * 96 }

/** Size of the print chart and the scale it gets on one page width (1 = natural size). */
export function measureKypPrintFlow(
  state: KypPrintFlowProps["state"],
  materialTypes: KypPrintFlowProps["materialTypes"],
  processTypes: KypPrintFlowProps["processTypes"],
  serverNames?: Map<string, string>,
): { width: number; height: number; scale: number; ownPage: boolean } {
  const flow = buildKypFlow(state, { materialTypes: materialTypes as KypMaterialType[], processTypes: processTypes as KypProcessType[], serverNames })
  const { w, h } = flowBounds(flow)
  const scale = PRINT_CONTENT_PX / w
  return { width: w, height: h, scale, ownPage: scale < FLOW_OWN_PAGE_SCALE }
}

export interface KypPrintFlowProps {
  state: Pick<KypEditorState, "materials" | "steps" | "packing">
  materialTypes: Pick<KypMaterialType, "code" | "name">[]
  processTypes: Pick<KypProcessType, "code" | "name">[]
  serverNames?: Map<string, string>
  /** The chart has its own page: a never-positioned chart is laid out in rows that fill the page (K018). */
  ownPage?: boolean
}

export function KypPrintFlow({ state, materialTypes, processTypes, serverNames, ownPage }: KypPrintFlowProps) {
  const flow = buildKypFlow(state, {
    materialTypes: materialTypes as KypMaterialType[],
    processTypes: processTypes as KypProcessType[],
    serverNames,
    wrap: ownPage ? FLOW_PAGE : undefined,
  })
  // Material nodes read like the legacy sheet ("RM-1 BASE POY" over the rest of the name); the K008 tag/title is the fallback.
  const matByNode = new Map(state.materials.map((m) => [materialNodeId(m.refKey), m]))
  const { minX, minY, w, h } = flowBounds(flow)

  return (
    <svg viewBox={`${minX} ${minY} ${w} ${h}`} role="img" aria-label="Flow chart process" data-testid="kyp-print-flow"
      xmlns="http://www.w3.org/2000/svg" fontSize={FONT} data-own-page={ownPage ? "true" : undefined}>
      <defs>
        <marker id="kyp-print-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#1f2937" />
        </marker>
      </defs>
      {flow.edges.map((e) => {
        // K018: the route comes from the shared router, so a line that jumps over a layer goes around the nodes in between.
        const r = flow.routes.get(e.id)
        if (!r) return null
        return (
          <g key={e.id} data-testid="kyp-print-edge" data-route={r.kind}>
            <path d={r.d} fill="none" stroke="#1f2937" strokeWidth={1.6} strokeLinejoin="round" markerEnd="url(#kyp-print-arrow)" />
            {e.label && (
              <g>
                <rect x={r.labelX - e.label.length * 3.4 - 3} y={r.labelY - 8} width={e.label.length * 6.8 + 6} height={14} rx={3} fill="#fff" stroke="#d00000" strokeWidth={0.6} />
                <text x={r.labelX} y={r.labelY + 3} textAnchor="middle" fontWeight={700} fontSize={12} fill="#d00000">{e.label}</text>
              </g>
            )}
          </g>
        )
      })}
      {flow.nodes.map((n) => {
        const d = n.data
        const max = Math.floor((n.width - 16) / CHAR_W)
        const isStep = d.kind === "step"
        const mat = matByNode.get(n.id)
        const typeLabel = mat ? (materialTypes.find((t) => t.code === mat.materialTypeCode)?.name || mat.materialTypeCode.replaceAll("_", " ")) : ""
        const head = isStep ? d.title.toUpperCase() : mat ? `RM-${mat.groupNo} ${typeLabel}` : d.tag
        const rest = mat && d.title.toUpperCase().startsWith(typeLabel.toUpperCase()) ? d.title.slice(typeLabel.length).trim() : d.title
        // Process: the narrative lines (TOP : x / + / BOTTOM : y / FINAL-..) then the output text, one line each (K017).
        const body = isStep ? [...(d.lines ?? []).map((l) => wrapText(l, max, 1)[0] ?? ""), ...wrapText(d.detail, max, 1)] : [...wrapText(rest, max, 2), ...wrapText(d.detail, max, 1)]
        const lines = [head, ...body]
        const cx = n.position.x + n.width / 2
        const top = n.position.y + n.height / 2 - (lines.length * 12) / 2 + 9
        return (
          <g key={n.id} data-testid={`kyp-print-node-${d.kind}`}>
            <rect x={n.position.x} y={n.position.y} width={n.width} height={n.height} rx={isStep ? 12 : 6} fill={TONE[d.kind].fill}
              stroke={TONE[d.kind].stroke} strokeWidth={d.kind === "packing" ? 2.2 : 1.5} />
            {d.kind === "packing" && (
              <rect x={n.position.x + 3} y={n.position.y + 3} width={n.width - 6} height={n.height - 6} rx={4} fill="none" stroke={TONE.packing.stroke} strokeWidth={0.8} />
            )}
            {lines.map((l, i) => (
              <text key={i} x={cx} y={top + i * 12} textAnchor="middle" fontWeight={i === 0 ? 700 : 400} fontSize={i === 0 ? 10.5 : FONT}>{l}</text>
            ))}
            {isStep && (
              <g data-testid="kyp-print-step-tag">
                <circle cx={cx} cy={n.position.y - 13} r={10} fill="#fff" stroke="#1e4a8f" strokeWidth={1.4} />
                <text x={cx} y={n.position.y - 9.5} textAnchor="middle" fontWeight={700} fontSize={d.tag.length > 2 ? 8 : 10}>{d.tag}</text>
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}
