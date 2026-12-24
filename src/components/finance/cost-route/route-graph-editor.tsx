"use client"

// RouteGraphEditor — level-based editor for cost_route_seq + cost_route_rm.
//
// Model is level-based (1 = FG, 2..N = upstream). Each level renders as a row
// of stage cards; each card lists its RM inputs (PRODUCT / GROUP).
//
// **UX rule (enforced):** users NEVER see or type a UUID / sys_id. Every
// reference is picked via a combobox keyed on human-readable code/name.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { isValidProductRmEdge } from "@/components/finance/cost-route/dag-rules"
import { computeGridPosition, RM_GAP_X, RM_GAP_Y, RM_W } from "@/components/finance/cost-route/route-graph-layout"
import { mergeSavedIds } from "@/components/finance/cost-route/route-save-merge"
import { attachBlockReason, spliceGraph } from "@/components/finance/cost-route/route-splice"
import {
  RouteSourcePickerList,
  RouteSourcePreview,
  useRouteSourcePicker,
} from "@/components/finance/cost-route/route-source-picker"
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  GitFork,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react"
import Link from "next/link"

import { CalculateButton } from "@/components/finance/calc-jobs/calculate-button"
import { ProductMasterCombobox } from "@/components/finance/comboboxes/product-master-combobox"
import { DuplicateRouteDialog } from "@/components/finance/cost-route/duplicate-route-dialog"
import { LinkedRequestsSheet } from "@/components/finance/cost-route/linked-requests-sheet"
import { RouteGraphEditPanel } from "@/components/finance/cost-route/route-graph-edit-panel"
import { RouteGraphFlow } from "@/components/finance/cost-route/route-graph-flow"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { StatusBadge } from "@/components/common/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { ConfirmDialog } from "@/components/shared"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  useCompleteRoute,
  useDeleteRoute,
  useRouteGraph,
  useSaveRouteGraph,
} from "@/hooks/finance/use-cost-route"
import { useRMGroups } from "@/hooks/finance/use-rm-group"
import {
  ScrollableDialogBody,
  ScrollableDialogContent,
  ScrollableDialogFooter,
  ScrollableDialogHeader,
} from "@/components/common/scrollable-dialog"
import {
  newUid,
  type CostRouteRm,
  type CostRouteSeq,
  type RmRefType,
  type RouteGraph,
} from "@/types/finance/cost-route"
import {
  DENIER_RATIO_DISABLED_HINT,
  denierFormula,
  displayRatio,
  isDenierLine,
} from "@/components/finance/cost-route/rm-ratio-display"
import { cn } from "@/lib/utils"

interface Props {
  headId: number
}

/** A stage held in open-dialog state. The uid is re-minted when the graph is
 * refetched without local edits, so the persisted id is the fallback. */
interface StageRef {
  uid: string
  seqId: number
}

function findStage(seqs: CostRouteSeq[], ref: StageRef): CostRouteSeq | undefined {
  return seqs.find((s) => s.uid === ref.uid) ?? seqs.find((s) => s.seqId !== 0 && s.seqId === ref.seqId)
}

export function RouteGraphEditor({ headId }: Props) {
  const { data: persisted, isLoading } = useRouteGraph(headId)
  const [working, setWorking] = useState<RouteGraph | null>(null)
  // Mirror `working` into a ref so F3's deferred link callback can read the
  // freshly-mutated graph without re-rendering.
  const workingRef = useRef<RouteGraph | null>(null)
  const [dirty, setDirty] = useState(false)
  // Unsaved edits other than positions — these wait for "Save draft".
  const hasUnsavedEditsRef = useRef(false)
  const markEdited = useCallback(() => {
    hasUnsavedEditsRef.current = true
    setDirty(true)
  }, [])
  const [stageDialogState, setStageDialogState] = useState<
    | { open: false }
    | { open: true; defaultLevel?: number; linkTo?: StageRef; linkDirection?: "upstream" | "downstream" }
  >({ open: false })
  const [forkOpen, setForkOpen] = useState(false)
  const [rmDialog, setRmDialog] = useState<StageRef | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [view, setView] = useState<"visual" | "cards">("visual")
  // Inline edit-panel selection — only one of these is set at a time.
  // Keyed on the client uid so new/unsaved elements are selectable pre-save.
  const [selectedSeqUid, setSelectedSeqUid] = useState<string | null>(null)
  const [selectedRmUid, setSelectedRmUid] = useState<string | null>(null)

  useEffect(() => {
    workingRef.current = working
  }, [working])

  const saveM = useSaveRouteGraph()
  const completeM = useCompleteRoute()
  const deleteM = useDeleteRoute()

  const graph = working ?? persisted ?? null
  const head = graph?.head ?? null
  const seqs = useMemo(() => graph?.seqs ?? [], [graph])
  const locked = head?.routingStatus === "LOCKED"
  const complete = head?.routingStatus === "COMPLETE"
  // Any status past DRAFT (COMPLETE or LOCKED) is "settled enough" to show the
  // nested-MB-flattened view for. This matters for MB Recipe auto-generated
  // routes (see mb_autogen_repository.go's mbInsertRouteHead): those are
  // created straight into COMPLETE and, unlike routes linked to a product
  // request, are never routed through the CPR lock/unlock flow that would
  // otherwise flip them to LOCKED — so gating solely on LOCKED meant their
  // nested MB Reference composition never rendered in the Visual tab at all.
  const showFlattened = locked || complete

  // Display-only: flattened nested-MB composition, fetched separately so it
  // never enters `working`/`persisted` (the graph that SaveRouteGraph sends).
  // Only fed to <RouteGraphFlow> once the route is past DRAFT (read-only-ish —
  // COMPLETE still allows edits via the native-row controls below, but the
  // flattened graph is additive/synthetic display data only; edit callbacks
  // look up their target by uid in `working`/`persisted` and silently no-op
  // for a spliced-in row that has no such uid, so this can never corrupt the
  // editable graph). While still DRAFT, users must only see/interact with
  // native rows.
  const { data: flattenedForDisplay } = useRouteGraph(headId, { includeNestedMb: showFlattened })

  // Merged display graph — native seqs/rms ALWAYS come from `graph` (working
  // ?? persisted) so drag / auto-arrange / save keep operating on real,
  // mutable state for BOTH DRAFT and COMPLETE routes alike (only LOCKED
  // disables interaction, via `nodesDraggable={!locked}` inside
  // RouteGraphFlow). Only EXTRA synthetic nested-MB rows from
  // `flattenedForDisplay` are spliced in for display, matched by the
  // persisted seqId/rmId — never by `uid`, since normalizeCostRouteSeq/Rm
  // mint a fresh random uid on every fetch, so the same native row fetched
  // via two separate useRouteGraph calls never shares one. Previously this
  // swapped the ENTIRE graph fed to <RouteGraphFlow> for `flattenedForDisplay`
  // whenever `showFlattened` was true, disconnecting the rendered nodes from
  // `working` and making drag/auto-arrange appear stuck for COMPLETE routes.
  const displayGraph = useMemo(() => {
    if (!graph) return null
    if (!showFlattened || !flattenedForDisplay) return graph
    const syntheticSeqs = flattenedForDisplay.seqs.filter((s) => !!s.originHeadId)
    const mergedNativeSeqs = graph.seqs.map((nativeSeq) => {
      if (!nativeSeq.seqId) return nativeSeq
      const flatMatch = flattenedForDisplay.seqs.find(
        (fs) => !fs.originHeadId && fs.seqId === nativeSeq.seqId,
      )
      const syntheticRms = flatMatch ? flatMatch.rms.filter((r) => !!r.originHeadId) : []
      if (syntheticRms.length === 0) return nativeSeq
      return { ...nativeSeq, rms: [...nativeSeq.rms, ...syntheticRms] }
    })
    return { head: graph.head, seqs: [...mergedNativeSeqs, ...syntheticSeqs] }
  }, [graph, flattenedForDisplay, showFlattened])

  const seqsByLevel = useMemo(() => {
    const groups = new Map<number, CostRouteSeq[]>()
    for (const s of seqs) {
      const lst = groups.get(s.routeLevel) ?? []
      lst.push(s)
      groups.set(s.routeLevel, lst)
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a - b)
      .map(([level, list]) => ({ level, list: list.sort((a, b) => a.routeSeq - b.routeSeq) }))
  }, [seqs])

  // Products available to feed a stage at level L: those produced at level > L.
  const upstreamProductsForLevel = useCallback(
    (level: number) => {
      const out: { productSysId: number; productCode?: string; productName?: string; level: number }[] = []
      const seen = new Set<number>()
      for (const s of seqs) {
        if (s.routeLevel > level && !seen.has(s.productSysId)) {
          seen.add(s.productSysId)
          out.push({
            productSysId: s.productSysId,
            productCode: s.productCode,
            productName: s.productName,
            level: s.routeLevel,
          })
        }
      }
      return out
    },
    [seqs],
  )

  // ---------- stage actions ----------
  // addStage returns the index of the newly-pushed seq in the next graph's
  // seqs array, so callers (e.g. F3 drop-on-pane) can immediately link it.
  // Because setState is async, we resolve the next index via a promise-like
  // callback pattern — actually we just append + return its index via a
  // synchronous read of the existing length BEFORE the setter runs. This
  // works because we always append at the end.
  const addStage = (
    level: number,
    productSysId: number,
    productCode?: string,
    productName?: string,
    meta?: { routeName?: string; routeItemCode?: string; routeShadeCode?: string; routeShadeName?: string },
  ): { newSeqUid: string } => {
    const newSeqUid = newUid()
    setWorking((prev) => {
      const base = prev ?? (persisted ? (JSON.parse(JSON.stringify(persisted)) as RouteGraph) : null)
      if (!base) return prev
      // max + 1, not count + 1: removing a middle stage leaves a gap, and
      // (head, level, seq) must stay unique.
      const lastSeq = Math.max(0, ...base.seqs.filter((s) => s.routeLevel === level).map((s) => s.routeSeq))
      // Pure updater: never mutate `prev`. Under React StrictMode the updater is
      // double-invoked with the same `prev`, so an in-place push would append the
      // stage twice with a shared uid. Build a fresh seqs array instead.
      const newSeq = {
        uid: newSeqUid,
        seqId: 0,
        headId,
        productSysId,
        productCode,
        productName,
        routeLevel: level,
        routeSeq: lastSeq + 1,
        routeName: meta?.routeName || undefined,
        routeItemCode: meta?.routeItemCode || undefined,
        routeShadeCode: meta?.routeShadeCode || undefined,
        routeShadeName: meta?.routeShadeName || undefined,
        positionX: 0,
        positionY: 0,
        rms: [],
      }
      return { ...base, seqs: [...base.seqs, newSeq] }
    })
    markEdited()
    return { newSeqUid }
  }

  const deleteStageByUid = (seqUid: string) => {
    setWorking((prev) => {
      const base = prev ?? (persisted ? (JSON.parse(JSON.stringify(persisted)) as RouteGraph) : null)
      if (!base) return prev
      const removed = base.seqs.find((s) => s.uid === seqUid)
      if (!removed) return base
      let seqs = base.seqs.filter((s) => s.uid !== seqUid)
      // PRODUCT inputs need a stage producing them, otherwise the save is refused.
      if (!seqs.some((s) => s.productSysId === removed.productSysId)) {
        seqs = seqs.map((s) => ({
          ...s,
          rms: s.rms.filter((r) => r.rmType !== "PRODUCT" || r.rmProductSysId !== removed.productSysId),
        }))
      }
      return { ...base, seqs }
    })
    markEdited()
  }

  // ---------- rm actions ----------
  // Callers may omit `uid` — a fresh client uid is always stamped here so the
  // new RM is immediately clickable/editable and delete targets exactly one.
  const addRm = useCallback((seqUid: string, rm: Omit<CostRouteRm, "uid"> & { uid?: string }) => {
    setWorking((prev) => {
      const base = prev ?? (persisted ? (JSON.parse(JSON.stringify(persisted)) as RouteGraph) : null)
      if (!base) return prev
      const seq = base.seqs.find((s) => s.uid === seqUid)
      if (!seq) return base
      const newRm: CostRouteRm = {
        ...rm,
        // Always stamp a fresh client uid so the new RM is immediately
        // clickable/editable and delete targets exactly this one.
        uid: rm.uid || newUid(),
        seqId: seq.seqId,
        parentProductSysId: seq.productSysId,
      }
      const updatedSeq = { ...seq, rms: [...(seq.rms ?? []), newRm] }
      return { ...base, seqs: base.seqs.map((s) => (s === seq ? updatedSeq : s)) }
    })
    markEdited()
  }, [persisted, markEdited])

  const setHeadNotes = (notes: string) => {
    setWorking((prev) => {
      const base = prev ?? (persisted ? (JSON.parse(JSON.stringify(persisted)) as RouteGraph) : null)
      if (!base) return prev
      return { ...base, head: { ...base.head, notes } }
    })
    markEdited()
  }

  // B4 — splice an entire COMPLETE/LOCKED source route in as new upstream
  // levels above `seqUid`'s stage, plus one bridge PRODUCT-RM on that stage
  // pointing at the source route's FG product. See route-splice.ts for the
  // pure level-shift/clone algorithm; self-reference is pre-checked by the
  // caller (AddRmDialog) before this is invoked.
  const spliceExistingRoute = (seqUid: string, sourceGraph: RouteGraph) => {
    setWorking((prev) => {
      const base = prev ?? (persisted ? (JSON.parse(JSON.stringify(persisted)) as RouteGraph) : null)
      if (!base) return prev
      const targetSeq = base.seqs.find((s) => s.uid === seqUid)
      if (!targetSeq) return base
      const { clonedSeqs, existingSeqs, bridgeRm } = spliceGraph({ sourceGraph, targetSeq, existingSeqs: base.seqs })
      const newBridgeRm: CostRouteRm = {
        ...bridgeRm,
        uid: newUid(),
        seqId: targetSeq.seqId,
        parentProductSysId: targetSeq.productSysId,
      }
      const updatedSeqs = existingSeqs.map((s) =>
        s.uid === seqUid ? { ...s, rms: [...(s.rms ?? []), newBridgeRm] } : s,
      )
      return { ...base, seqs: [...updatedSeqs, ...clonedSeqs] }
    })
    markEdited()
  }

  const deleteRm = (rmUid: string) => {
    setWorking((prev) => {
      const base = prev ?? (persisted ? (JSON.parse(JSON.stringify(persisted)) as RouteGraph) : null)
      if (!base) return prev
      const updatedSeqs = base.seqs.map((seq) =>
        seq.rms.some((r) => r.uid === rmUid)
          ? { ...seq, rms: seq.rms.filter((r) => r.uid !== rmUid) }
          : seq,
      )
      return { ...base, seqs: updatedSeqs }
    })
    markEdited()
  }

  // ---------- position autosave (drag / auto-arrange) ----------
  // Layout changes must persist without a manual "Save draft" click, for
  // DRAFT and COMPLETE alike (only LOCKED blocks edits). Position-only edits
  // (drag-stop, auto-arrange) autosave through the same mutation the manual
  // button uses, so error toasts keep working via useSaveRouteGraph's
  // onError. The manual "Save draft" button stays for non-position edits
  // (stages, RM ratios, notes, etc); while any of those is unsaved, positions
  // wait for it too, because a save always sends the whole graph.
  const isSavingRef = useRef(false)
  useEffect(() => {
    isSavingRef.current = saveM.isPending
  }, [saveM.isPending])

  // Persist `toSave` and, once the server confirms it, drop the local working
  // copy (+ dirty flag) when nothing changed while the save was in flight.
  // Without this the editor kept rendering the stale pre-save `working` graph
  // forever (rmId/seqId 0 for new rows, stale effectiveRatio on edge labels,
  // "Save draft" never going away), so a successful save looked like a no-op.
  const saveGraph = useCallback(
    (toSave: RouteGraph, opts?: { onSaved?: () => void }) => {
      saveM.mutate(
        { headId, graph: toSave },
        {
          onSuccess: (saved) => {
            if (workingRef.current === toSave) {
              workingRef.current = null
              hasUnsavedEditsRef.current = false
              setWorking(null)
              setDirty(false)
            } else {
              setWorking((prev) => prev && mergeSavedIds(prev, toSave, saved))
            }
            opts?.onSaved?.()
          },
        },
      )
    },
    [headId, saveM],
  )

  const positionAutosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const triggerPositionAutosave = useCallback(() => {
    if (locked) return
    const current = workingRef.current
    if (!current || hasUnsavedEditsRef.current) return
    if (isSavingRef.current) {
      // A save is already in flight — skip this tick. The next position
      // change re-marks dirty and re-schedules, so nothing is lost, just
      // deferred to the next change instead of racing the in-flight save.
      return
    }
    saveGraph(current)
  }, [locked, saveGraph])

  // Debounced trigger for drag-stop — coalesces rapid multi-node drags into a
  // single save ~700ms after the last position change.
  const schedulePositionAutosave = useCallback(() => {
    if (locked) return
    if (positionAutosaveTimer.current) clearTimeout(positionAutosaveTimer.current)
    positionAutosaveTimer.current = setTimeout(() => {
      positionAutosaveTimer.current = null
      triggerPositionAutosave()
    }, 700)
  }, [locked, triggerPositionAutosave])

  useEffect(() => {
    return () => {
      if (positionAutosaveTimer.current) clearTimeout(positionAutosaveTimer.current)
    }
  }, [])

  // ---------- React Flow native actions ----------

  // Persist a stage's drag position (keyed on the client uid). `autosave`
  // defaults to true (debounced) — auto-arrange passes false per-call and
  // triggers one immediate save itself once every position is written.
  const updateSeqPosition = useCallback(
    (seqUid: string, x: number, y: number, opts?: { autosave?: boolean }) => {
      let changed = false
      setWorking((prev) => {
        const base = prev ?? (persisted ? (JSON.parse(JSON.stringify(persisted)) as RouteGraph) : null)
        if (!base) return prev
        const seq = base.seqs.find((s) => s.uid === seqUid)
        if (!seq) return base
        if (seq.positionX === x && seq.positionY === y) return base
        changed = true
        // Pure updater — replace the target seq, never mutate `prev` in place.
        return {
          ...base,
          seqs: base.seqs.map((s) => (s.uid === seqUid ? { ...s, positionX: x, positionY: y } : s)),
        }
      })
      if (!changed) return
      setDirty(true)
      if (opts?.autosave !== false) schedulePositionAutosave()
    },
    [persisted, schedulePositionAutosave],
  )

  // Persist an ITEM/GROUP RM's drag position (keyed on the client uid).
  const updateRmPosition = useCallback(
    (rmUid: string, x: number, y: number, opts?: { autosave?: boolean }) => {
      let changed = false
      setWorking((prev) => {
        const base = prev ?? (persisted ? (JSON.parse(JSON.stringify(persisted)) as RouteGraph) : null)
        if (!base) return prev
        let localChanged = false
        const seqs = base.seqs.map((seq) => {
          const idx = (seq.rms ?? []).findIndex((r) => r.uid === rmUid)
          if (idx < 0) return seq
          const rm = seq.rms[idx]
          if (rm.positionX === x && rm.positionY === y) return seq
          localChanged = true
          const rms = [...seq.rms]
          rms[idx] = { ...rm, positionX: x, positionY: y }
          return { ...seq, rms }
        })
        if (!localChanged) return base
        changed = true
        return { ...base, seqs }
      })
      if (!changed) return
      setDirty(true)
      if (opts?.autosave !== false) schedulePositionAutosave()
    },
    [persisted, schedulePositionAutosave],
  )

  // Auto-arrange (post-ship fix 4c) — explicit user action only, recomputes
  // EVERY seq/RM position via the same shared grid function buildFlow()
  // uses for its fallback layout, and writes them all back through the
  // existing position setters. Never runs automatically on render/change.
  // Skips the per-call debounce (autosave: false) and instead saves once,
  // immediately, after React has flushed every position update above.
  const handleAutoArrange = useCallback(() => {
    if (locked || !graph) return
    const byLevel = new Map<number, CostRouteSeq[]>()
    for (const s of graph.seqs) {
      const list = byLevel.get(s.routeLevel) ?? []
      list.push(s)
      byLevel.set(s.routeLevel, list)
    }
    const levels = Array.from(byLevel.keys()).sort((a, b) => a - b)
    const maxLevel = levels.length > 0 ? Math.max(...levels) : 1
    for (const level of levels) {
      const list = (byLevel.get(level) ?? []).slice().sort((a, b) => a.routeSeq - b.routeSeq)
      list.forEach((s, idx) => {
        const { x, y } = computeGridPosition(level, idx, maxLevel)
        updateSeqPosition(s.uid, x, y, { autosave: false })
        const localRms = (s.rms ?? []).filter((r) => r.rmType !== "PRODUCT")
        localRms.forEach((rm, rmIdx) => {
          updateRmPosition(rm.uid, x - (RM_W + RM_GAP_X), y + rmIdx * RM_GAP_Y, { autosave: false })
        })
      })
    }
    if (positionAutosaveTimer.current) {
      clearTimeout(positionAutosaveTimer.current)
      positionAutosaveTimer.current = null
    }
    // Defer one frame so the position setState updates above have flushed
    // into `workingRef` before we read it for the save payload.
    requestAnimationFrame(() => triggerPositionAutosave())
  }, [locked, graph, updateSeqPosition, updateRmPosition, triggerPositionAutosave])

  // Add a PRODUCT-RM by drawing an edge from upstream → downstream stage
  // (keyed on client uids so newly-added, unsaved stages can be linked).
  const addProductRmFromEdge = useCallback(
    (upstreamSeqUid: string, downstreamSeqUid: string) => {
      if (locked) return
      const current = working ?? persisted
      if (!current) return
      const upstream = current.seqs.find((s) => s.uid === upstreamSeqUid)
      const downstream = current.seqs.find((s) => s.uid === downstreamSeqUid)
      if (!upstream || !downstream) return
      const verdict = isValidProductRmEdge(current, upstream, downstream)
      if (!verdict.ok) {
        toast.error(verdict.reason)
        return
      }
      addRm(downstream.uid, {
        rmId: 0,
        seqId: downstream.seqId,
        parentProductSysId: downstream.productSysId,
        rmType: "PRODUCT",
        rmProductSysId: upstream.productSysId,
        routeRmName: upstream.productCode
          ? `${upstream.productCode}${upstream.productName ? " — " + upstream.productName : ""}`
          : upstream.productName,
        routeRmRatio: 1,
      })
      toast.success("Linked stages — saved as PRODUCT input.")
    },
    [locked, working, persisted, addRm],
  )

  // Click stage node → open inline edit panel (stays on React Flow view).
  // We still keep stageCardRefs so the "Open in Cards view" escape hatch can
  // scroll to the right card.
  const stageCardRefs = useRef<Map<string, HTMLDivElement | null>>(new Map())
  const handleStageClick = useCallback((seqUid: string) => {
    // Keyed on the stable client uid — new/unsaved stages are editable too.
    setSelectedRmUid(null)
    setSelectedSeqUid(seqUid)
  }, [])

  // Click edge → open inline edit panel for that RM (keyed on client uid).
  const handleEdgeClick = useCallback((rmUid: string) => {
    setSelectedSeqUid(null)
    setSelectedRmUid(rmUid)
  }, [])

  // Update a single RM's ratio (used by both seq-panel rows + rm-panel).
  const updateRmRatio = useCallback(
    (rmUid: string, next: number) => {
      if (!Number.isFinite(next) || next <= 0) return
      setWorking((prev) => {
        const base = prev ?? (persisted ? (JSON.parse(JSON.stringify(persisted)) as RouteGraph) : null)
        if (!base) return prev
        // Pure updater — rebuild the target seq's rms array, never mutate `prev`.
        const seqs = base.seqs.map((seq) =>
          seq.rms.some((r) => r.uid === rmUid)
            ? { ...seq, rms: seq.rms.map((r) => (r.uid === rmUid ? { ...r, routeRmRatio: next } : r)) }
            : seq,
        )
        return { ...base, seqs }
      })
      markEdited()
    },
    [persisted, markEdited],
  )

  // F3 — user drew from a node handle and dropped on the empty canvas. Open
  // AddStageDialog pre-filled with a level hint and a "link back to source"
  // intent. The dialog's onAdd callback will append the new stage and link.
  const handleDropOnPane = useCallback(
    (sourceSeqUid: string, handleType: "source" | "target") => {
      if (locked) return
      const current = working ?? persisted
      if (!current) return
      const sourceSeq = current.seqs.find((s) => s.uid === sourceSeqUid)
      if (!sourceSeq) return
      // handleType === "source" = dragged from the BOTTOM handle = adding a
      // DOWNSTREAM stage (one level shallower than source).
      // handleType === "target" = dragged from the TOP handle = adding an
      // UPSTREAM stage (one level deeper than source).
      const linkDirection: "upstream" | "downstream" =
        handleType === "target" ? "upstream" : "downstream"
      const defaultLevel =
        linkDirection === "upstream"
          ? sourceSeq.routeLevel + 1
          : Math.max(1, sourceSeq.routeLevel - 1)
      setStageDialogState({
        open: true,
        defaultLevel,
        linkTo: { uid: sourceSeqUid, seqId: sourceSeq.seqId },
        linkDirection,
      })
    },
    [locked, working, persisted],
  )

  const openRmDialog = (seqUid: string) =>
    setRmDialog({ uid: seqUid, seqId: seqs.find((s) => s.uid === seqUid)?.seqId ?? 0 })
  const rmStage = rmDialog ? findStage(seqs, rmDialog) : undefined
  const closeRmDialog = () => {
    if (!rmStage) toast.error("That stage is no longer in this route, so nothing was added.")
    setRmDialog(null)
  }

  if (isLoading || !graph) {
    return (
      <div className="flex h-96 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading route graph…
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
            <Link href="/finance/routes">
              <ArrowLeft className="mr-1 h-4 w-4" /> Back to routes
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold">
            {head?.productCode ? `${head.productCode}` : "Route"}
            {head?.productName ? <span className="ml-2 text-base font-normal text-muted-foreground">{head.productName}</span> : null}
          </h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <StatusBadge status={head?.routingStatus} type="route" size="sm" />
            <span>version v{head?.version}</span>
          </div>
          {!locked && (
            <details className="mt-2">
              <summary className="cursor-pointer select-none text-xs text-muted-foreground hover:text-foreground transition-colors">
                {head?.notes ? "Edit notes" : "Add notes (optional)"}
              </summary>
              <Textarea
                placeholder="Routing notes (optional)…"
                className="mt-1.5 h-14 resize-none text-xs"
                value={head?.notes ?? ""}
                onChange={(e) => setHeadNotes(e.target.value)}
              />
            </details>
          )}
          {locked && head?.notes && (
            <p className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap">{head.notes}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkedRequestsSheet headId={headId} />
          <CalculateButton
            routeHeadId={headId}
            size="sm"
            disabled={head?.routingStatus === "DRAFT"}
            disabledReason="Mark route COMPLETE before calculating"
          />
          <Button variant="outline" size="sm" onClick={() => setForkOpen(true)}>
            <GitFork className="mr-1 h-4 w-4" /> Fork
          </Button>
          {!locked && (
            <Button onClick={() => setStageDialogState({ open: true })} variant="outline">
              <Plus className="mr-1 h-4 w-4" /> Add stage
            </Button>
          )}
          {dirty && !locked && (
            <Button onClick={() => graph && saveGraph(graph)} disabled={saveM.isPending}>
              <Save className="mr-1 h-4 w-4" /> {saveM.isPending ? "Saving…" : "Save draft"}
            </Button>
          )}
          {head?.routingStatus === "DRAFT" && (
            <Button
              onClick={() => {
                // Unsaved edits would otherwise be silently left behind when
                // the route is completed — persist them first.
                if (dirty && working) saveGraph(working, { onSaved: () => completeM.mutate({ headId }) })
                else completeM.mutate({ headId })
              }}
              disabled={saveM.isPending || completeM.isPending}
              variant="outline"
            >
              <CheckCircle2 className="mr-1 h-4 w-4" /> Mark complete
            </Button>
          )}
          {!locked && (
            <Button
              onClick={() => setDeleteConfirmOpen(true)}
              variant="ghost"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="mr-1 h-4 w-4" /> Delete
            </Button>
          )}
        </div>
      </div>

      {locked && (
        <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
          <Lock className="h-4 w-4 shrink-0" />
          Route is <strong>LOCKED</strong> — editing disabled. Manage lock from the product request detail page.
        </div>
      )}

      {complete && (
        <Card className="border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300">
          Status: COMPLETE. Edits are still allowed — Lock the route to freeze it for calculation.
        </Card>
      )}

      {/* View toggle */}
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={view === "visual" ? "default" : "outline"}
          onClick={() => setView("visual")}
        >
          Visual (React Flow)
        </Button>
        <Button
          size="sm"
          variant={view === "cards" ? "default" : "outline"}
          onClick={() => setView("cards")}
        >
          Cards
        </Button>
      </div>

      {seqsByLevel.length === 0 && (
        <Card className="p-8 text-center text-muted-foreground">
          No stages yet. Add the level-1 stage that produces this FG product.
        </Card>
      )}

      {view === "visual" && seqsByLevel.length > 0 && graph && (
        <div className="relative">
          <RouteGraphFlow
            graph={displayGraph ?? graph}
            locked={locked}
            onAddStage={!locked ? () => setStageDialogState({ open: true }) : undefined}
            onAddRm={!locked ? openRmDialog : undefined}
            onAutoArrange={!locked ? handleAutoArrange : undefined}
            onStagePositionChange={updateSeqPosition}
            onRmPositionChange={updateRmPosition}
            onConnectStages={addProductRmFromEdge}
            onStageClick={handleStageClick}
            onEdgeClick={handleEdgeClick}
            onDropOnPane={!locked ? handleDropOnPane : undefined}
          />
          {/* Inline edit panel — Bug 2 (stage) + Bug 5 (RM edge). */}
          <EditPanelHost
            graph={graph}
            locked={locked}
            selectedSeqUid={selectedSeqUid}
            selectedRmUid={selectedRmUid}
            onClose={() => {
              setSelectedSeqUid(null)
              setSelectedRmUid(null)
            }}
            onChangeRmRatio={updateRmRatio}
            onRemoveRm={(rmUid) => {
              deleteRm(rmUid)
              setSelectedRmUid(null)
            }}
            onAddRm={openRmDialog}
            onRemoveStage={(seqUid) => {
              deleteStageByUid(seqUid)
              setSelectedSeqUid(null)
            }}
            onOpenInCards={(seqUid) => {
              setView("cards")
              requestAnimationFrame(() => {
                const el = stageCardRefs.current.get(seqUid)
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "center" })
                  el.classList.add("ring-2", "ring-primary")
                  setTimeout(() => el.classList.remove("ring-2", "ring-primary"), 1500)
                }
              })
              setSelectedSeqUid(null)
              setSelectedRmUid(null)
            }}
          />
        </div>
      )}

      {view === "cards" && seqsByLevel.map(({ level, list }) => (
        <div key={level} className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Level {level}
            {level === 1 ? " — Finished good" : ` — Upstream stage ${level - 1}`}
          </h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((s) => {
              return (
                <Card
                  key={s.uid}
                  className="p-3 transition-shadow"
                  ref={(el: HTMLDivElement | null) => {
                    if (el) stageCardRefs.current.set(s.uid, el)
                    else stageCardRefs.current.delete(s.uid)
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs text-muted-foreground">
                        L{s.routeLevel} · seq {s.routeSeq}
                      </div>
                      <div className="font-medium">
                        {s.productCode ? (
                          <>
                            <span className="text-muted-foreground">{s.productCode}</span>
                            {s.productName ? <span className="ml-1">· {s.productName}</span> : null}
                          </>
                        ) : (
                          s.productName || "(no product)"
                        )}
                      </div>
                    </div>
                    {!locked && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-red-500"
                        onClick={() => deleteStageByUid(s.uid)}
                        title="Remove stage"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="mt-3 space-y-1">
                    {(s.rms ?? []).length === 0 ? (
                      <div className="text-xs italic text-muted-foreground">No inputs.</div>
                    ) : (
                      s.rms.map((rm) => (
                        <div
                          key={rm.uid}
                          className="flex items-center justify-between rounded border bg-muted/30 px-2 py-1 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2 flex-1">
                            <span className={`shrink-0 rounded px-1 py-0.5 text-[10px] font-medium border ${
                              rm.rmType === "GROUP"
                                ? "border-purple-400 text-purple-700 dark:text-purple-300"
                                : rm.rmType === "PRODUCT"
                                ? "border-emerald-400 text-emerald-700 dark:text-emerald-300"
                                : "border-amber-400 text-amber-700 dark:text-amber-300"
                            }`}>
                              {rm.rmType}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-mono">
                                {rm.rmType === "PRODUCT"
                                  ? rm.rmProductName || rm.rmProductCode || rm.routeRmName || "—"
                                  : rm.routeRmName || rm.rmItemCode || rm.rmGroupCode || "—"}
                              </div>
                              <div
                                className="text-[10px] text-muted-foreground"
                                title={isDenierLine(rm) ? `${denierFormula(s, rm)} — ${DENIER_RATIO_DISABLED_HINT}` : undefined}
                              >
                                ×{displayRatio(rm)}
                                {isDenierLine(rm) && (
                                  <span className="ml-1 rounded border px-1 font-medium">Denier</span>
                                )}
                              </div>
                            </div>
                          </div>
                          {!locked && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6 text-red-500"
                              onClick={() => deleteRm(rm.uid)}
                              title="Remove RM"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      ))
                    )}
                    {!locked && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start text-xs"
                        onClick={() => openRmDialog(s.uid)}
                      >
                        <Plus className="mr-1 h-3 w-3" /> Add RM input
                      </Button>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      ))}

      {stageDialogState.open && (
      <AddStageDialog
        open
        onClose={() => setStageDialogState({ open: false })}
        existingSeqs={seqs}
        headProductSysId={head?.productSysId ?? 0}
        defaultLevel={stageDialogState.defaultLevel}
        onAdd={(level, productSysId, productCode, productName, meta) => {
          const { newSeqUid } = addStage(level, productSysId, productCode, productName, meta)
          // F3 link-after-add: if we opened the dialog by dropping on the pane,
          // wire a PRODUCT-RM between the source seq and the newly-created seq.
          if (stageDialogState.open && stageDialogState.linkTo) {
            const linkTo = stageDialogState.linkTo
            const direction = stageDialogState.linkDirection ?? "upstream"
            // Defer one frame so the working state setter has flushed.
            requestAnimationFrame(() => {
              const current = (workingRef.current ?? persisted) as RouteGraph | null
              if (!current) return
              const newSeq = current.seqs.find((s) => s.uid === newSeqUid)
              const sourceSeq = findStage(current.seqs, linkTo)
              if (!newSeq || !sourceSeq) {
                toast.error("Stage added, but not linked: the stage you started from is no longer in this route.")
                return
              }
              // Newly-added seq has seqId === 0 (unsaved). PRODUCT-RM expects
              // both ends to exist; we add it by the downstream stage's uid.
              // The dag-rules validator accepts unsaved seqs (seqId !== 0 check
              // is guarded). Pick upstream vs downstream based on direction.
              const [upstream, downstream] =
                direction === "upstream"
                  ? [newSeq, sourceSeq]
                  : [sourceSeq, newSeq]
              const verdict = isValidProductRmEdge(current, upstream, downstream)
              if (!verdict.ok) {
                toast.error(verdict.reason)
                return
              }
              addRm(downstream.uid, {
                rmId: 0,
                seqId: downstream.seqId,
                parentProductSysId: downstream.productSysId,
                rmType: "PRODUCT",
                rmProductSysId: upstream.productSysId,
                routeRmName: upstream.productCode
                  ? `${upstream.productCode}${upstream.productName ? " — " + upstream.productName : ""}`
                  : upstream.productName,
                routeRmRatio: 1,
              })
              toast.success("Stage added and linked.")
            })
          }
          setStageDialogState({ open: false })
        }}
      />
      )}

      <DuplicateRouteDialog
        open={forkOpen}
        onClose={() => setForkOpen(false)}
        sourceHeadId={headId}
        sourceProductCode={head?.productCode}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete this route?"
        description="This route head and all its stages will be permanently deleted. This cannot be undone."
        variant="destructive"
        confirmText="Delete"
        isLoading={deleteM.isPending}
        onConfirm={() => {
          deleteM.mutate({ headId })
          setDeleteConfirmOpen(false)
        }}
      />

      {rmDialog && (
        <AddRmDialog
          open
          onClose={() => setRmDialog(null)}
          // Stage that's receiving the RM:
          stageLevel={rmStage?.routeLevel ?? 1}
          // Products produced at higher levels are candidates for PRODUCT-type RM:
          upstreamProducts={upstreamProductsForLevel(rmStage?.routeLevel ?? 1)}
          headProductSysId={head?.productSysId ?? 0}
          stage={rmStage}
          routeSeqs={seqs}
          onAdd={(rm) => {
            if (rmStage) addRm(rmStage.uid, rm)
            closeRmDialog()
          }}
          onAttachRoute={(sourceGraph) => {
            if (rmStage) spliceExistingRoute(rmStage.uid, sourceGraph)
            closeRmDialog()
          }}
        />
      )}
    </div>
  )
}

// ============================================================================
// Edit-panel render helper — Bug 2 (stage click) + Bug 5 (RM edge click).
// Picks the right panel mode based on selectedSeqUid / selectedRmUid.
// ============================================================================

function EditPanelHost({
  graph,
  locked,
  selectedSeqUid,
  selectedRmUid,
  onClose,
  onChangeRmRatio,
  onRemoveRm,
  onAddRm,
  onRemoveStage,
  onOpenInCards,
}: {
  graph: RouteGraph
  locked: boolean
  selectedSeqUid: string | null
  selectedRmUid: string | null
  onClose: () => void
  onChangeRmRatio: (rmUid: string, next: number) => void
  onRemoveRm: (rmUid: string) => void
  onAddRm: (seqUid: string) => void
  onRemoveStage: (seqUid: string) => void
  onOpenInCards: (seqUid: string) => void
}) {
  if (selectedSeqUid !== null) {
    const seq = graph.seqs.find((s) => s.uid === selectedSeqUid)
    if (!seq) return null
    return (
      <RouteGraphEditPanel
        mode="seq"
        seq={seq}
        locked={locked}
        onClose={onClose}
        onChangeRmRatio={onChangeRmRatio}
        onRemoveRm={onRemoveRm}
        onAddRm={() => onAddRm(selectedSeqUid)}
        onRemoveStage={() => onRemoveStage(selectedSeqUid)}
        onOpenInCards={() => onOpenInCards(selectedSeqUid)}
      />
    )
  }
  if (selectedRmUid !== null) {
    for (const seq of graph.seqs) {
      const rm = seq.rms.find((r) => r.uid === selectedRmUid)
      if (rm) {
        return (
          <RouteGraphEditPanel
            mode="rm"
            seq={seq}
            rm={rm}
            locked={locked}
            onClose={onClose}
            onChangeRatio={(ratio) => onChangeRmRatio(selectedRmUid, ratio)}
            onRemove={() => onRemoveRm(selectedRmUid)}
          />
        )
      }
    }
  }
  return null
}

// ============================================================================
// Add Stage dialog — picks output product via ProductMasterCombobox.
// ============================================================================

function AddStageDialog({
  open,
  onClose,
  existingSeqs,
  headProductSysId,
  defaultLevel,
  onAdd,
}: {
  open: boolean
  onClose: () => void
  existingSeqs: CostRouteSeq[]
  headProductSysId: number
  defaultLevel?: number
  onAdd: (level: number, productSysId: number, productCode?: string, productName?: string, meta?: { routeName?: string; routeItemCode?: string; routeShadeCode?: string; routeShadeName?: string }) => void
}) {
  const nextLevel = Math.max(0, ...existingSeqs.map((s) => s.routeLevel)) + 1
  const [level, setLevel] = useState<number>(defaultLevel ?? nextLevel)
  const [picked, setPicked] = useState<{ id: number; code: string; name: string } | null>(null)
  const [routeName, setRouteName] = useState("")
  const [routeItemCode, setRouteItemCode] = useState("")
  const [routeShadeCode, setRouteShadeCode] = useState("")
  const [routeShadeName, setRouteShadeName] = useState("")

  let levelError: string | undefined
  if (!Number.isInteger(level) || level < 1) levelError = "Enter a whole number, 1 or higher."
  else if (level > nextLevel) levelError = `Pick level ${nextLevel} or lower. Levels cannot be skipped.`
  else if (level === 1 && existingSeqs.some((s) => s.routeLevel === 1))
    levelError = "Level 1 already has a stage, and a route can only have one."

  let productError: string | undefined
  if (picked && existingSeqs.some((s) => s.productSysId === picked.id))
    productError = "This product already has a stage in this route."
  else if (picked && level > 1 && picked.id === headProductSysId)
    productError = "This is the route's finished good, so it can only be at level 1."
  else if (picked && level === 1 && !levelError && picked.id !== headProductSysId)
    productError = "Level 1 must produce the route's finished good."

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <ScrollableDialogContent className="max-w-lg">
        <ScrollableDialogHeader>
          <DialogTitle>Add stage</DialogTitle>
          <DialogDescription>
            A stage produces one product at a route level. 1 = finished good.
          </DialogDescription>
        </ScrollableDialogHeader>
        <ScrollableDialogBody className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="stage-level">Route level</Label>
            <Input
              id="stage-level"
              type="number"
              min={1}
              value={level}
              onChange={(e) => setLevel(Number(e.target.value) || 1)}
              aria-invalid={!!levelError}
              aria-describedby={levelError ? "stage-level-error" : undefined}
            />
            {levelError && (
              <p id="stage-level-error" className="text-xs text-destructive">
                {levelError}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              1 = Finished good. Each higher level is one step upstream.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>Output product *</Label>
            <ProductMasterCombobox
              value={picked?.id}
              onChange={(id, code, name) => setPicked({ id, code, name })}
              placeholder="Search product by code or name…"
              aria-describedby={productError ? "stage-product-error" : undefined}
            />
            {productError && (
              <p id="stage-product-error" className="text-xs text-destructive">
                {productError}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              The product this stage produces (intermediate or FG).
            </p>
          </div>
          <details className="text-xs">
            <summary className="cursor-pointer text-muted-foreground select-none">Additional metadata (optional)</summary>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Route name</Label>
                <Input value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="e.g. Main spin" className="h-9 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">ERP item code</Label>
                <Input value={routeItemCode} onChange={(e) => setRouteItemCode(e.target.value)} placeholder="e.g. ACY0000001" className="h-9 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Shade code</Label>
                <Input value={routeShadeCode} onChange={(e) => setRouteShadeCode(e.target.value)} placeholder="NL" className="h-9 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Shade name</Label>
                <Input value={routeShadeName} onChange={(e) => setRouteShadeName(e.target.value)} placeholder="NATURAL" className="h-9 text-sm" />
              </div>
            </div>
          </details>
        </ScrollableDialogBody>
        <ScrollableDialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!picked || !!levelError || !!productError}
            onClick={() => {
              if (!picked) return
              const meta = {
                routeName: routeName || undefined,
                routeItemCode: routeItemCode || undefined,
                routeShadeCode: routeShadeCode || undefined,
                routeShadeName: routeShadeName || undefined,
              }
              onAdd(level, picked.id, picked.code, picked.name, meta)
            }}
          >
            Add stage
          </Button>
        </ScrollableDialogFooter>
      </ScrollableDialogContent>
    </Dialog>
  )
}

// ============================================================================
// Add RM dialog — discriminator picks combobox flavor.
// ============================================================================

interface UpstreamProduct {
  productSysId: number
  productCode?: string
  productName?: string
  level: number
}

type AddRmSourceMode = "manual" | "attach"

// Exported (only) so B4's mode-toggle / self-reference-guard tests can mount
// it directly without pulling in the full RouteGraphEditor + React Flow tree.
export function AddRmDialog({
  open,
  onClose,
  stageLevel,
  upstreamProducts,
  headProductSysId,
  stage,
  routeSeqs,
  onAdd,
  onAttachRoute,
}: {
  open: boolean
  onClose: () => void
  stageLevel: number
  upstreamProducts: UpstreamProduct[]
  /** The route's own head product — excluded from the attach picker and used for the self-reference guard. */
  headProductSysId: number
  /** The receiving stage. */
  stage?: CostRouteSeq
  /** All stages of this route — products they already make are reused on attach. */
  routeSeqs?: CostRouteSeq[]
  onAdd: (rm: Omit<CostRouteRm, "uid">) => void
  /** B4 — splice mode: caller merges the fetched source graph in as new upstream levels. */
  onAttachRoute: (sourceGraph: RouteGraph) => void
}) {
  const [sourceMode, setSourceMode] = useState<AddRmSourceMode>("manual")
  const [rmType, setRmType] = useState<RmRefType>("PRODUCT")
  const [productPick, setProductPick] = useState<UpstreamProduct | null>(null)
  const [groupPick, setGroupPick] = useState<{ code: string; name: string } | null>(null)
  const [ratio, setRatio] = useState("1")
  const [subType, setSubType] = useState("")
  const [shadeCode, setShadeCode] = useState("")
  const [shadeName, setRmShadeName] = useState("")
  const [notes, setNotes] = useState("")

  const picker = useRouteSourcePicker(headProductSysId)
  const [attachError, setAttachError] = useState<string | undefined>(undefined)

  const availableUpstream = upstreamProducts.filter(
    (p) => !stage?.rms.some((rm) => rm.rmType === "PRODUCT" && rm.rmProductSysId === p.productSysId),
  )
  // Allowed: some routes use the same group twice on purpose.
  const isRepeatedGroup =
    !!groupPick?.code && !!stage?.rms.some((rm) => rm.rmType === "GROUP" && rm.rmGroupCode === groupPick.code)

  const reusedOnAttach =
    stage && routeSeqs && picker.sourceGraph
      ? spliceGraph({ sourceGraph: picker.sourceGraph, targetSeq: stage, existingSeqs: routeSeqs }).reusedSeqs
      : []

  const isValid =
    Number(ratio) > 0 &&
    ((rmType === "PRODUCT" && !!productPick) ||
      (rmType === "GROUP" && !!groupPick?.code))

  function handleClose() {
    picker.reset()
    setSourceMode("manual")
    setAttachError(undefined)
    onClose()
  }

  function handleAttachConfirm() {
    if (!picker.sourceGraph) return
    // Client-side pre-check (incl. the backend's ErrSelfReferencingRoute guard)
    // — fast UX feedback; SaveGraph re-validates server-side regardless.
    const reason = attachBlockReason(picker.sourceGraph, headProductSysId, stage, routeSeqs)
    setAttachError(reason)
    if (reason) return
    onAttachRoute(picker.sourceGraph)
    picker.reset()
    setSourceMode("manual")
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <ScrollableDialogContent className="max-w-lg">
        <ScrollableDialogHeader>
          <DialogTitle>Add RM input</DialogTitle>
          <DialogDescription>
            {sourceMode === "manual"
              ? "Feeding the stage at level " +
                stageLevel +
                ". PRODUCT comes from another stage in this routing; GROUP is a raw-material group."
              : "Splice a whole COMPLETE or LOCKED route in as new upstream stages feeding this stage."}
          </DialogDescription>
        </ScrollableDialogHeader>
        <ScrollableDialogBody className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={sourceMode === "manual" ? "default" : "outline"}
              onClick={() => setSourceMode("manual")}
            >
              Pick existing product/item/group
            </Button>
            <Button
              type="button"
              size="sm"
              variant={sourceMode === "attach" ? "default" : "outline"}
              onClick={() => setSourceMode("attach")}
            >
              Attach an existing route
            </Button>
          </div>

          {sourceMode === "manual" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="rm-type">Source</Label>
                <Select
                  value={rmType}
                  onValueChange={(v) => {
                    setRmType(v as RmRefType)
                    setProductPick(null)
                    setGroupPick(null)
                  }}
                >
                  <SelectTrigger id="rm-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PRODUCT">PRODUCT — from another stage in this routing</SelectItem>
                    <SelectItem value="GROUP">GROUP — RM group (cons/stock/PO)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {rmType === "PRODUCT" && (
                <div className="space-y-1.5">
                  <Label>Upstream stage (must be at higher level)</Label>
                  <UpstreamProductPicker
                    candidates={availableUpstream}
                    value={productPick}
                    onChange={setProductPick}
                  />
                  {availableUpstream.length === 0 && (
                    <p className="mt-1 text-xs text-amber-700">
                      {upstreamProducts.length === 0
                        ? `No upstream stages yet. Add a stage at level > ${stageLevel} first.`
                        : "Every upstream product is already an input of this stage."}
                    </p>
                  )}
                </div>
              )}

              {rmType === "GROUP" && (
                <div className="space-y-1.5">
                  <Label>RM group</Label>
                  <RmGroupCombobox value={groupPick?.code} onChange={(code, name) => setGroupPick({ code, name })} />
                  {isRepeatedGroup && (
                    <p role="status" className="mt-1 text-xs text-amber-700">
                      This group is already an input of this stage. Adding it again counts it twice.
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rm-ratio">Ratio per output unit *</Label>
                  <Input
                    id="rm-ratio"
                    type="number"
                    step="0.01"
                    min={0.0001}
                    value={ratio}
                    onChange={(e) => setRatio(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rm-subtype">Sub type (optional)</Label>
                  <Input
                    id="rm-subtype"
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                    placeholder="WARP / WEFT"
                  />
                </div>
              </div>
              <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground select-none">Additional metadata (optional)</summary>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Shade code</Label>
                    <Input value={shadeCode} onChange={(e) => setShadeCode(e.target.value)} placeholder="NL" className="h-9 text-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Shade name</Label>
                    <Input value={shadeName} onChange={(e) => setRmShadeName(e.target.value)} placeholder="NATURAL" className="h-9 text-sm" />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs">Notes</Label>
                    <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes…" className="h-9 text-sm" />
                  </div>
                </div>
              </details>
            </>
          )}

          {sourceMode === "attach" && (
            <div className="space-y-4">
              {picker.step === "pick" && <RouteSourcePickerList state={picker} />}

              {picker.step === "confirm" && picker.selectedRoute && (
                <RouteSourcePreview state={picker} targetLabel={`this stage (level ${stageLevel})`}>
                  <Alert>
                    <AlertTitle className="text-xs font-semibold">What gets spliced in</AlertTitle>
                    <AlertDescription className="text-xs">
                      The stages of the source route are copied in as new upstream levels above this stage
                      (shared upstream products, e.g. masterbatch/POY, reference the <strong>same existing
                      products</strong> — not new copies). One new bridge input is added on this stage pointing at
                      the source route&apos;s finished-good product, ratio 1.0 (editable after).
                      {reusedOnAttach.length > 0 && (
                        <p>
                          Already in this route, so reused instead of copied:{" "}
                          <strong>{reusedOnAttach.map((s) => s.productCode || s.productName).join(", ")}</strong>.
                        </p>
                      )}
                    </AlertDescription>
                  </Alert>

                  {attachError && (
                    <Alert variant="destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertTitle className="text-xs font-semibold">Can&apos;t attach this route</AlertTitle>
                      <AlertDescription className="text-xs">{attachError}</AlertDescription>
                    </Alert>
                  )}
                </RouteSourcePreview>
              )}
            </div>
          )}
        </ScrollableDialogBody>
        <ScrollableDialogFooter>
          {sourceMode === "manual" && (
            <>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                disabled={!isValid}
                onClick={() => {
                  const ratioNum = Number(ratio) || 1
                  const rmExtra = {
                    routeRmShadeCode: shadeCode || undefined,
                    routeRmShadeName: shadeName || undefined,
                    notes: notes || undefined,
                    subType: subType || undefined,
                  }
                  if (rmType === "PRODUCT" && productPick) {
                    onAdd({
                      rmId: 0,
                      seqId: 0,
                      parentProductSysId: 0,
                      rmType: "PRODUCT",
                      rmProductSysId: productPick.productSysId,
                      routeRmName: productPick.productCode
                        ? `${productPick.productCode}${productPick.productName ? " — " + productPick.productName : ""}`
                        : productPick.productName,
                      routeRmRatio: ratioNum,
                      ...rmExtra,
                    })
                    return
                  }
                  if (rmType === "GROUP" && groupPick) {
                    onAdd({
                      rmId: 0,
                      seqId: 0,
                      parentProductSysId: 0,
                      rmType: "GROUP",
                      rmGroupCode: groupPick.code,
                      routeRmName: groupPick.name,
                      routeRmRatio: ratioNum,
                      ...rmExtra,
                    })
                  }
                }}
              >
                Add input
              </Button>
            </>
          )}
          {sourceMode === "attach" && picker.step === "confirm" && (
            <>
              <Button
                variant="ghost"
                onClick={() => {
                  setAttachError(undefined)
                  picker.back()
                }}
              >
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
              </Button>
              <Button onClick={handleAttachConfirm} disabled={picker.isGraphLoading || !picker.sourceGraph}>
                Attach route
              </Button>
            </>
          )}
          {sourceMode === "attach" && picker.step === "pick" && (
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
          )}
        </ScrollableDialogFooter>
      </ScrollableDialogContent>
    </Dialog>
  )
}

// ============================================================================
// UpstreamProductPicker — restricts to products produced at higher levels in
// the current routing graph (avoid full master search; the candidates list is
// already small).
// ============================================================================

function UpstreamProductPicker({
  candidates,
  value,
  onChange,
}: {
  candidates: UpstreamProduct[]
  value: UpstreamProduct | null
  onChange: (p: UpstreamProduct) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={candidates.length === 0}
          className={cn("w-full justify-between font-normal")}
        >
          {value ? (
            <span className="truncate">
              <span className="text-muted-foreground">{value.productCode}</span>
              {value.productName ? <span className="ml-1">— {value.productName}</span> : null}
              <span className="ml-1 text-xs text-muted-foreground">(L{value.level})</span>
            </span>
          ) : (
            <span className="text-muted-foreground">
              {candidates.length === 0 ? "No upstream product to add" : "Select upstream product…"}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command shouldFilter>
          <CommandInput placeholder="Filter by product code or name…" />
          <CommandList>
            <CommandEmpty>No matches.</CommandEmpty>
            <CommandGroup>
              {candidates.map((c) => (
                <CommandItem
                  key={`${c.productSysId}`}
                  value={`${c.productCode ?? ""} ${c.productName ?? ""}`}
                  onSelect={() => {
                    onChange(c)
                    setOpen(false)
                  }}
                >
                  <div className="flex w-full items-center justify-between">
                    <span>
                      <span className="text-muted-foreground">{c.productCode}</span>
                      {c.productName ? <span className="ml-1">— {c.productName}</span> : null}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      L{c.level}
                    </Badge>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

// ============================================================================
// RmGroupCombobox — inline, code-driven.
// ============================================================================

function RmGroupCombobox({
  value,
  onChange,
}: {
  value?: string
  onChange: (code: string, name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const { data, isLoading } = useRMGroups({ search, page: 1, pageSize: 50 })
  const groups = (data?.data ?? []) as Array<{ groupCode: string; groupName?: string; group_code?: string; group_name?: string }>
  const selected = groups.find((g) => (g.groupCode || g.group_code) === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between font-normal">
          {selected ? (
            <span className="truncate">
              <span className="text-muted-foreground">{selected.groupCode || selected.group_code}</span>
              {(selected.groupName || selected.group_name) ? <span className="ml-1">— {selected.groupName || selected.group_name}</span> : null}
            </span>
          ) : (
            <span className="text-muted-foreground">Select RM group…</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Filter by group code or name…" value={search} onValueChange={setSearch} />
          <CommandList>
            {isLoading && (
              <div className="py-4 text-center text-sm text-muted-foreground">Loading…</div>
            )}
            <CommandEmpty>No RM group matches.</CommandEmpty>
            <CommandGroup>
              {groups.map((g) => {
                const code = g.groupCode || g.group_code || ""
                const name = g.groupName || g.group_name || ""
                return (
                  <CommandItem
                    key={code}
                    value={`${code} ${name}`}
                    onSelect={() => {
                      onChange(code, name)
                      setOpen(false)
                    }}
                  >
                    <span className="text-muted-foreground">{code}</span>
                    {name ? <span className="ml-1">— {name}</span> : null}
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
