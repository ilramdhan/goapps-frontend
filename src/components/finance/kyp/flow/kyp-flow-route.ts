// KYP flow chart edge routing (K018, PRD F4). Pure geometry, no React: the @xyflow chart and the print SVG share it.
//
// An edge normally is a smooth curve from the right side of the source to the left side of the target. When that
// curve would run through another node (an edge that jumps over one or more layers, e.g. VELOURA A1 -> C behind B),
// it is routed as a detour: out of the source, up or down to a free lane above/below the nodes in between, along
// the lane, then down/up to the target. Rules:
//   - a detour never passes through a node (the lane clears every node that lies horizontally between the ends);
//   - two detours get different lanes; nested detours are ordered so they do not cross;
//   - edges that leave one node, or enter one node, use different points on its side, so two lines to the same
//     node never end on the same spot (and a detour never starts on top of the direct line of the same source).
// The decision is geometric (it looks at the real node boxes), so it keeps working for nodes the user dragged.

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Pt {
  x: number
  y: number
}

export interface RouteInput {
  id: string
  source: string
  target: string
}

export interface EdgeRoute {
  id: string
  /** SVG path data. */
  d: string
  kind: "direct" | "detour"
  /** Where the edge label sits. */
  labelX: number
  labelY: number
  /** The line as a polyline (a curve is sampled): used by tests and for collision checks. */
  points: Pt[]
  start: Pt
  end: Pt
}

/** Distance the line keeps from a node it passes. */
export const ROUTE_CLEARANCE = 8
/** Gap between a detour lane and the nodes it passes, and between two lanes. */
const LANE_GAP = 34
const LANE_STEP = 9
/** Where a detour leaves the source / enters the target, measured from the node side. */
const EDGE_OFFSET = 24
const EDGE_STEP = 8
const MAX_EDGE_OFFSET = 84
const CORNER = 10

const r1 = (n: number) => Math.round(n * 10) / 10

function bezierPoints(a: Pt, b: Pt, dx: number): Pt[] {
  const out: Pt[] = []
  const n = 24
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const k = 1 - u
    out.push({
      x: k ** 3 * a.x + 3 * k * k * u * (a.x + dx) + 3 * k * u * u * (b.x - dx) + u ** 3 * b.x,
      y: k ** 3 * a.y + 3 * k * k * u * a.y + 3 * k * u * u * b.y + u ** 3 * b.y,
    })
  }
  return out
}

/** Whether a polyline passes through `rect` grown by `margin` (dense sampling along every segment). */
export function polylineHitsRect(points: Pt[], rect: Rect, margin = 0): boolean {
  const x0 = rect.x - margin
  const y0 = rect.y - margin
  const x1 = rect.x + rect.w + margin
  const y1 = rect.y + rect.h + margin
  const inside = (p: Pt) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3))
    for (let s = 0; s <= steps; s++) {
      if (inside({ x: a.x + ((b.x - a.x) * s) / steps, y: a.y + ((b.y - a.y) * s) / steps })) return true
    }
  }
  return false
}

/** Polyline through `pts` with rounded corners, as SVG path data. */
function roundedPath(pts: Pt[], radius: number): string {
  let d = `M${r1(pts[0].x)},${r1(pts[0].y)}`
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]
    const a = pts[i - 1]
    const b = pts[i + 1]
    const d1 = Math.hypot(a.x - p.x, a.y - p.y)
    const d2 = Math.hypot(b.x - p.x, b.y - p.y)
    const rr = Math.min(radius, d1 / 2, d2 / 2)
    if (rr < 0.5) {
      d += ` L${r1(p.x)},${r1(p.y)}`
      continue
    }
    const s = { x: p.x + ((a.x - p.x) / d1) * rr, y: p.y + ((a.y - p.y) / d1) * rr }
    const e = { x: p.x + ((b.x - p.x) / d2) * rr, y: p.y + ((b.y - p.y) / d2) * rr }
    d += ` L${r1(s.x)},${r1(s.y)} Q${r1(p.x)},${r1(p.y)} ${r1(e.x)},${r1(e.y)}`
  }
  const last = pts[pts.length - 1]
  return `${d} L${r1(last.x)},${r1(last.y)}`
}

interface Plan {
  e: RouteInput
  s: Rect
  t: Rect
  detour: boolean
  side: "up" | "down"
  lane: number
  /** Number of detours on the same side whose span overlaps and that lie further out (0 = outermost). */
  outer: number
  sy: number
  ty: number
  /** Ends in different rows of a wrapped layout: routed through the free band between the rows. */
  xrow: boolean
  /** Order among the row-changing edges of the same band. */
  idx: number
}

/** Print layout cut into rows (K018): nodes of other rows never block a line, and a row change runs through a band between rows. */
export interface RouteOptions {
  rowOf: Map<string, number>
  /** `bandTop[r]` = y of the top of the free band above row r (r >= 1). */
  bandTop: number[]
  bandH: number
}

/**
 * Routes every edge. `rects` = box of every node by id; edges whose ends are missing are left out of the result.
 */
export function routeKypEdges(allRects: Map<string, Rect>, edges: RouteInput[], opt?: RouteOptions): Map<string, EdgeRoute> {
  const rects = allRects
  const rowOf = opt?.rowOf
  /** Rects a line of this plan may collide with: the nodes of its own row (all nodes when the chart is one row). */
  const obstacles = (p: Plan): [string, Rect][] =>
    [...rects].filter(([id]) => !rowOf || rowOf.get(id) === rowOf.get(p.e.source))
  const plans: Plan[] = []
  for (const e of edges) {
    const s = rects.get(e.source)
    const t = rects.get(e.target)
    if (!s || !t) continue
    const xrow = !!rowOf && rowOf.get(e.source) !== rowOf.get(e.target)
    plans.push({ e, s, t, detour: false, side: "up", lane: 0, outer: 0, sy: s.y + s.h / 2, ty: t.y + t.h / 2, xrow, idx: 0 })
  }
  // Row-changing edges: later columns get the deeper lane so a line never crosses the drop of the one before it.
  if (opt) {
    const byBand = new Map<number, Plan[]>()
    for (const p of plans) if (p.xrow) byBand.set(rowOf!.get(p.e.source)!, [...(byBand.get(rowOf!.get(p.e.source)!) ?? []), p])
    for (const list of byBand.values()) {
      list.sort((a, b) => b.s.x - a.s.x || a.sy - b.sy || a.e.id.localeCompare(b.e.id)).forEach((p, i) => (p.idx = i))
    }
  }

  // 1. Which edges must detour: the direct curve (centre to centre) runs through another node.
  for (const p of plans) {
    if (p.xrow || p.t.x - (p.s.x + p.s.w) < 20) continue
    const a = { x: p.s.x + p.s.w, y: p.sy }
    const b = { x: p.t.x, y: p.ty }
    const pts = bezierPoints(a, b, Math.max(30, Math.abs(b.x - a.x) / 2))
    for (const [id, r] of obstacles(p)) {
      if (id === p.e.source || id === p.e.target) continue
      if (polylineHitsRect(pts, r, ROUTE_CLEARANCE)) {
        p.detour = true
        break
      }
    }
  }

  // 2. Lanes: above or below every node that lies between the ends, the nearer side first; a side whose detour
  // would still touch a node is skipped.
  const spanOf = (p: Plan) => ({ a: p.s.x + p.s.w, b: p.t.x })
  const detours = plans.filter((p) => p.detour)
  for (const p of detours) {
    const { a, b } = spanOf(p)
    let top = Infinity
    let bottom = -Infinity
    for (const [id, r] of obstacles(p)) {
      if (id === p.e.source || id === p.e.target) continue
      if (r.x < b && r.x + r.w > a) {
        top = Math.min(top, r.y)
        bottom = Math.max(bottom, r.y + r.h)
      }
    }
    if (top === Infinity) {
      p.detour = false
      continue
    }
    const up = top - LANE_GAP
    const down = bottom + LANE_GAP
    const costUp = Math.abs(p.sy - up) + Math.abs(p.ty - up)
    const costDown = Math.abs(p.sy - down) + Math.abs(p.ty - down)
    const order: ("up" | "down")[] = costUp <= costDown ? ["up", "down"] : ["down", "up"]
    const free = (lane: number) => {
      const xa = p.s.x + p.s.w + EDGE_OFFSET
      const xb = p.t.x - EDGE_OFFSET
      const pts = [{ x: p.s.x + p.s.w, y: p.sy }, { x: xa, y: p.sy }, { x: xa, y: lane }, { x: xb, y: lane }, { x: xb, y: p.ty }, { x: p.t.x, y: p.ty }]
      for (const [id, r] of obstacles(p)) {
        if (id === p.e.source || id === p.e.target) continue
        if (polylineHitsRect(pts, r, 2)) return false
      }
      return true
    }
    p.side = order.find((s) => free(s === "up" ? up : down)) ?? order[0]
    p.lane = p.side === "up" ? up : down
  }
  const live = detours.filter((p) => p.detour)
  const overlaps = (p: Plan, q: Plan) => spanOf(p).a < spanOf(q).b && spanOf(q).a < spanOf(p).b
  // Inner (short) detours first; a later one on the same side that overlaps is pushed one lane further out.
  const byLength = [...live].sort((p, q) => spanOf(p).b - spanOf(p).a - (spanOf(q).b - spanOf(q).a) || p.e.id.localeCompare(q.e.id))
  const order = new Map(byLength.map((p, i) => [p, i]))
  byLength.forEach((p, i) => {
    for (const q of byLength.slice(0, i)) {
      if (q.side !== p.side || !overlaps(p, q)) continue
      p.lane = p.side === "up" ? Math.min(p.lane, q.lane - LANE_STEP) : Math.max(p.lane, q.lane + LANE_STEP)
    }
  })
  for (const p of live) {
    p.outer = live.filter((q) => q !== p && q.side === p.side && overlaps(p, q) && order.get(q)! > order.get(p)!).length
  }

  // 3. Points on the node sides: outgoing / incoming edges of a node are spread over its side, ordered so the
  // lines do not cross: detours above first (outermost on top), direct edges by the y of the other end, detours below last.
  const outOf = new Map<string, Plan[]>()
  const into = new Map<string, Plan[]>()
  for (const p of plans) {
    outOf.set(p.e.source, [...(outOf.get(p.e.source) ?? []), p])
    into.set(p.e.target, [...(into.get(p.e.target) ?? []), p])
  }
  const key = (p: Plan, otherY: number, out: boolean): [number, number] =>
    p.xrow ? (out ? [2, p.idx] : [0, p.idx]) : !p.detour ? [1, otherY] : p.side === "up" ? [0, p.outer] : [2, -p.outer]
  const slotY = new Map<string, number>()
  const spread = (groups: Map<string, Plan[]>, tag: "s" | "t") => {
    for (const [node, list] of groups) {
      const r = rects.get(node)!
      const sorted = [...list].sort((p, q) => {
        const kp = key(p, tag === "s" ? p.ty : p.sy, tag === "s")
        const kq = key(q, tag === "s" ? q.ty : q.sy, tag === "s")
        return kp[0] - kq[0] || kp[1] - kq[1] || p.e.id.localeCompare(q.e.id)
      })
      sorted.forEach((p, i) => slotY.set(`${tag}:${p.e.id}`, sorted.length === 1 ? r.y + r.h / 2 : r.y + (r.h * (i + 1)) / (sorted.length + 1)))
    }
  }
  spread(outOf, "s")
  spread(into, "t")

  // 4. Paths.
  const out = new Map<string, EdgeRoute>()
  for (const p of plans) {
    const start = { x: p.s.x + p.s.w, y: slotY.get(`s:${p.e.id}`)! }
    const end = { x: p.t.x, y: slotY.get(`t:${p.e.id}`)! }
    if (p.xrow && opt) {
      const lane = opt.bandTop[rowOf!.get(p.e.source)! + 1] + 14 + p.idx * LANE_STEP
      const xa = start.x + EDGE_OFFSET + EDGE_STEP * p.idx
      const xb = end.x - EDGE_OFFSET - EDGE_STEP * p.idx
      const points = [start, { x: xa, y: start.y }, { x: xa, y: lane }, { x: xb, y: lane }, { x: xb, y: end.y }, end]
      out.set(p.e.id, { id: p.e.id, kind: "detour", points, start, end, labelX: xa + Math.min(70, Math.max(0, (xb - xa) / 2)), labelY: lane, d: roundedPath(points, CORNER) })
      continue
    }
    if (!p.detour) {
      const dx = Math.max(30, Math.abs(end.x - start.x) / 2)
      const points = bezierPoints(start, end, dx)
      const mid = points[Math.floor(points.length / 2)]
      out.set(p.e.id, {
        id: p.e.id, kind: "direct", points, start, end, labelX: mid.x, labelY: mid.y,
        d: `M${r1(start.x)},${r1(start.y)} C${r1(start.x + dx)},${r1(start.y)} ${r1(end.x - dx)},${r1(end.y)} ${r1(end.x)},${r1(end.y)}`,
      })
      continue
    }
    const xa = start.x + Math.min(MAX_EDGE_OFFSET, EDGE_OFFSET + EDGE_STEP * p.outer)
    const xb = end.x - Math.min(MAX_EDGE_OFFSET, EDGE_OFFSET + EDGE_STEP * p.outer)
    const points = [start, { x: xa, y: start.y }, { x: xa, y: p.lane }, { x: xb, y: p.lane }, { x: xb, y: end.y }, end]
    out.set(p.e.id, {
      id: p.e.id, kind: "detour", points, start, end, labelX: xa + Math.min(70, (xb - xa) / 2), labelY: p.lane, d: roundedPath(points, CORNER),
    })
  }
  return out
}
