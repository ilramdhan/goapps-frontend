import type { RouteGraph } from "@/types/finance/cost-route"

/**
 * mergeSavedIds — copies the ids the server gave to new rows onto a `working`
 * graph that was edited while the save was in flight. Without them the next save
 * would delete and re-insert those rows. uids are regenerated on every fetch, so
 * rows are matched on what was `sent`: stages by (level, seq), new inputs by
 * order (the server inserts them in payload order, so ids ascend).
 */
export function mergeSavedIds(working: RouteGraph, sent: RouteGraph, saved: RouteGraph): RouteGraph {
  const seqIds = new Map<string, number>()
  const rmIds = new Map<string, number>()
  for (const s of sent.seqs) {
    const match = saved.seqs.find((x) => x.routeLevel === s.routeLevel && x.routeSeq === s.routeSeq)
    if (!match) continue
    seqIds.set(s.uid, match.seqId)
    const known = new Set(s.rms.map((r) => r.rmId))
    const newIds = match.rms.map((r) => r.rmId).filter((id) => !known.has(id)).sort((a, b) => a - b)
    const newRms = s.rms.filter((r) => r.rmId === 0)
    if (newIds.length === newRms.length) newRms.forEach((r, i) => rmIds.set(r.uid, newIds[i]))
  }
  return {
    ...working,
    seqs: working.seqs.map((s) => {
      const seqId = seqIds.get(s.uid) ?? s.seqId
      return { ...s, seqId, rms: s.rms.map((r) => ({ ...r, seqId, rmId: rmIds.get(r.uid) ?? r.rmId })) }
    }),
  }
}
