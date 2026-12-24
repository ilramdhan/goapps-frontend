// route-splice — pure logic for B4's "Attach an existing route" splice mode
// inside route-graph-editor.tsx's AddRmDialog.
//
// A user picks a COMPLETE/LOCKED source route (via the shared
// route-source-picker) to splice in at a single RM slot on the target seq
// `S` (level N). The source graph is cloned in as new upstream levels above S,
// except products that already have a stage in the target (the calc engine adds
// up every stage of a product, so a second one would double its cost), and one new "bridge" PRODUCT-RM is added on S pointing at the
// source route's finished-good product. Nothing is remapped — every cloned
// seq keeps its original `productSysId` verbatim, so shared upstream
// products (e.g. masterbatch, POY) still resolve by identity, exactly like
// the existing SaveGraph persistence model (see graph-fork design §3).
//
// Level-shift math: source level 1 (source's own FG) lands at target level
// N+1; source level k lands at target level N+k. So shift == N (the target
// seq's own level).
import { newUid, type CostRouteRm, type CostRouteSeq, type RouteGraph } from "@/types/finance/cost-route"
import { wouldCreateCycle } from "@/components/finance/cost-route/dag-rules"
import { computeGridPosition } from "@/components/finance/cost-route/route-graph-layout"

/** computeLevelShift — shift applied to every source-graph level so its
 * level-1 (FG) seq lands one level above the target seq (level targetLevel + 1). */
export function computeLevelShift(targetLevel: number): number {
  return targetLevel
}

/**
 * isSelfReferencing — client-side pre-check mirroring the backend's
 * ErrSelfReferencingRoute guard (graph.go ValidateLevels): true if any seq
 * in the source graph produces the SAME product as the target route's own
 * head. Since every spliced-in seq lands at level > 1 (shift >= 1 whenever
 * the target seq is at level >= 1, which it always is), any such match
 * would create a self-consuming cycle once merged.
 */
export function isSelfReferencing(sourceGraph: RouteGraph, targetHeadProductSysId: number): boolean {
  return sourceGraph.seqs.some((s) => s.productSysId === targetHeadProductSysId)
}

/**
 * attachBlockReason — why `sourceGraph` cannot be attached to a stage, or
 * undefined when it can. Guarantees spliceGraph never gets a source that would
 * yield a bridge input without a product reference.
 */
export function attachBlockReason(
  sourceGraph: RouteGraph,
  targetHeadProductSysId: number,
  targetSeq?: CostRouteSeq,
  existingSeqs: CostRouteSeq[] = [],
): string | undefined {
  if (isSelfReferencing(sourceGraph, targetHeadProductSysId)) {
    return "This route (or one of its own upstream stages) eventually produces this product itself — attaching it here would create a self-consuming cycle. Pick a different source route."
  }
  const fgProductSysId = sourceGraph.seqs.find((s) => s.routeLevel === 1)?.productSysId
  if (!fgProductSysId) {
    return "This route has no level-1 (finished good) stage with a product, so there is nothing to link to. Pick a different source route."
  }
  if (targetSeq && consumes(targetSeq, fgProductSysId)) {
    return "This route's finished-good product is already an input of this stage. Remove that input first or pick a different source route."
  }
  if (targetSeq && spliceGraph({ sourceGraph, targetSeq, existingSeqs }).hasLoop) {
    return "This route shares products with the current route in a way that would create a loop: a product would need itself as an input. Pick a different source route."
  }
  return undefined
}

function consumes(seq: CostRouteSeq, productSysId: number): boolean {
  return seq.rms.some((rm) => rm.rmType === "PRODUCT" && rm.rmProductSysId === productSysId)
}

export interface SpliceParams {
  /** The full source route graph to clone in (already fetched via useRouteGraph). */
  sourceGraph: RouteGraph
  /** The target seq (in the merged/target graph) receiving the new bridge RM. */
  targetSeq: CostRouteSeq
  /** The target graph's current seqs — products they already produce are reused, not cloned. */
  existingSeqs: CostRouteSeq[]
  /** Injectable uid generator, overridable in tests for deterministic output. */
  makeUid?: () => string
}

export interface SpliceResult {
  /** Cloned source seqs (+ their cloned RMs), ready to append to the target graph's seqs array. */
  clonedSeqs: CostRouteSeq[]
  /** `existingSeqs`, with a reused stage (and its producers) moved deeper where its new consumer needs it. */
  existingSeqs: CostRouteSeq[]
  /** The existing stages that the bridge RM or a cloned stage now takes its input from. */
  reusedSeqs: CostRouteSeq[]
  /** True when a product would end up needing itself — the result must not be used. */
  hasLoop: boolean
  /** The new bridge RM to append onto the target seq — caller stamps `uid`/`seqId`/`parentProductSysId`. */
  bridgeRm: Omit<CostRouteRm, "uid">
}

/**
 * spliceGraph — clones the seqs (and their RMs) of `sourceGraph` that the
 * target lacks into the target graph at shifted levels, plus computes the
 * bridge RM. Pure aside from `makeUid` (defaults to the real `newUid()`), so
 * tests can inject a deterministic id generator.
 */
export function spliceGraph({ sourceGraph, targetSeq, existingSeqs, makeUid = newUid }: SpliceParams): SpliceResult {
  const shift = computeLevelShift(targetSeq.routeLevel)
  const sourceSeqs = sourceGraph.seqs

  // One stage per product: skip what the target already makes, and repeats.
  const kept = new Set(
    sourceSeqs.filter(
      (s, i) =>
        !existingSeqs.some((e) => e.productSysId === s.productSysId) &&
        sourceSeqs.findIndex((x) => x.productSysId === s.productSysId) === i,
    ),
  )
  // Then skip stages that only fed a skipped one. A stage that never had a
  // consumer stays: production routes have those.
  const isOrphan = (s: CostRouteSeq) => {
    const consumers = sourceSeqs.filter((x) => consumes(x, s.productSysId))
    return consumers.length > 0 && !consumers.some((x) => kept.has(x))
  }
  for (let orphan = [...kept].find(isOrphan); orphan; orphan = [...kept].find(isOrphan)) kept.delete(orphan)

  const clones: CostRouteSeq[] = [...kept].map((s) => ({
    ...s,
    uid: makeUid(),
    seqId: 0, // unsaved — insert semantics on next SaveGraph
    headId: targetSeq.headId,
    // productSysId copied verbatim — NOT remapped, so shared upstream
    // products resolve by identity exactly like SaveGraph already does.
    routeLevel: s.routeLevel + shift,
    rms: s.rms.map((rm) => ({
      ...rm,
      uid: makeUid(),
      rmId: 0,
      seqId: 0,
      parentProductSysId: s.productSysId,
    })),
  }))

  const sourceFg = sourceSeqs.find((s) => s.routeLevel === 1)
  const bridgeRm: Omit<CostRouteRm, "uid"> = {
    rmId: 0,
    seqId: targetSeq.seqId,
    parentProductSysId: targetSeq.productSysId,
    rmType: "PRODUCT",
    rmProductSysId: sourceFg?.productSysId ?? 0,
    routeRmName: sourceFg?.productCode
      ? `${sourceFg.productCode}${sourceFg.productName ? " — " + sourceFg.productName : ""}`
      : sourceFg?.productName,
    routeRmRatio: 1,
  }

  // Every producer must sit deeper than its consumer. Start at the stages with
  // new inputs, push their producers deeper where needed, and cascade upstream.
  const merged = [...existingSeqs, ...clones]
  const levels = new Map(merged.map((s) => [s, s.routeLevel]))
  const levelOf = (s: CostRouteSeq) => levels.get(s) ?? s.routeLevel
  const inputsOf = (s: CostRouteSeq) => (s === targetSeq ? [...s.rms, bridgeRm] : s.rms)
  // The deepest stage of a repeated product is the one the save check looks at.
  const producerOf = (rm: Omit<CostRouteRm, "uid">) =>
    rm.rmType === "PRODUCT"
      ? merged
          .filter((s) => s.productSysId === rm.rmProductSysId)
          .reduce<CostRouteSeq | undefined>((a, b) => (a && levelOf(a) >= levelOf(b) ? a : b), undefined)
      : undefined

  const fgStage = producerOf(bridgeRm)
  let hasLoop = !!fgStage && wouldCreateCycle({ ...sourceGraph, seqs: merged }, fgStage, targetSeq)
  // No valid layout is deeper than this, so going past it means a loop.
  const levelLimit = Math.max(0, ...levels.values()) + merged.length
  const queue = [targetSeq, ...clones]
  for (let s = queue.shift(); s && !hasLoop; s = queue.shift()) {
    for (const rm of inputsOf(s)) {
      const producer = producerOf(rm)
      const needed = levelOf(s) + 1
      if (!producer || levelOf(producer) >= needed) continue
      // Level 1 is the head's own stage, which can never feed another one.
      if (levelOf(producer) === 1 || needed > levelLimit) hasLoop = true
      levels.set(producer, needed)
      queue.push(producer)
    }
  }

  // Seed routeSeq counters from the target graph's current occupancy at each
  // level so moved and cloned stages each get a distinct slot.
  const levelCounts = new Map<number, number>()
  for (const s of existingSeqs) {
    levelCounts.set(s.routeLevel, Math.max(levelCounts.get(s.routeLevel) ?? 0, s.routeSeq))
  }
  // Max level of the merged graph, so computeGridPosition's y matches what
  // buildFlow() will compute once this graph is re-rendered.
  const maxLevel = Math.max(1, ...levels.values())
  // Real grid coordinates (not (0,0)), continuing after whatever already
  // occupies the level.
  const place = (s: CostRouteSeq): CostRouteSeq => {
    const routeLevel = levelOf(s)
    const routeSeq = (levelCounts.get(routeLevel) ?? 0) + 1
    levelCounts.set(routeLevel, routeSeq)
    const { x, y } = computeGridPosition(routeLevel, routeSeq - 1, maxLevel)
    // Position 0 = laid out beside the stage; the old spot belongs to its old place.
    const rms = s.rms.map((rm) => ({ ...rm, positionX: 0, positionY: 0 }))
    return { ...s, routeLevel, routeSeq, positionX: x, positionY: y, rms }
  }

  const linked = new Set([bridgeRm, ...clones.flatMap((s) => s.rms)].map(producerOf))
  return {
    existingSeqs: existingSeqs.map((s) => (levelOf(s) === s.routeLevel ? s : place(s))),
    clonedSeqs: clones.map(place),
    reusedSeqs: existingSeqs.filter((s) => linked.has(s)),
    hasLoop,
    bridgeRm,
  }
}
