"use client"

// KYP flow chart (PRD F4): raw materials -> processes -> packing, drawn from the editor state.
// DRAFT (editable): nodes can be dragged, positions go back to the editor state and are saved with the draft;
// "Auto arrange" lays everything out again. RELEASED/SUPERSEDED: read-only, no dragging. Nodes at (0,0)
// (never positioned) are placed by the auto layout. Built on @xyflow/react with its own small layout (KD-05).

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTheme } from "next-themes"
import {
  BaseEdge,
  Background,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Panel,
  Position,
  ReactFlow,
  useNodesState,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"
import { LayoutGrid } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { KypEditorState } from "@/types/finance/kyp"
import type { KypMaterialType, KypProcessType } from "@/types/generated/finance/v1/kyp_master"
import { buildKypFlow, type KypFlowEdge, type KypFlowNode, type KypFlowNodeData } from "./kyp-flow-graph"
import { autoArrangePositions, type FlowPositions } from "./kyp-flow-layout"
import { routeKypEdges, type EdgeRoute } from "./kyp-flow-route"

export interface KypFlowChartProps {
  state: Pick<KypEditorState, "materials" | "steps" | "packing">
  materialTypes: KypMaterialType[]
  processTypes: KypProcessType[]
  readOnly: boolean
  serverNames?: Map<string, string>
  /** New positions of the moved nodes (node id -> x/y). Only called when not read-only. */
  onPositionsChange?: (positions: FlowPositions) => void
}

type KypNode = Node<KypFlowNodeData, "kyp">

const KIND_STYLE: Record<KypFlowNodeData["kind"], string> = {
  material: "border-amber-500 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700",
  step: "border-blue-400 bg-card dark:border-blue-700",
  packing: "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-700",
}

function KypFlowNodeView({ data }: NodeProps<KypNode>) {
  return (
    <div className={cn("h-full w-full overflow-hidden rounded-md border px-3 py-2 text-card-foreground shadow-sm", KIND_STYLE[data.kind])}
      data-testid={`kyp-node-${data.kind}`}>
      {/* A material takes lines too when it is made from other materials (KD-11). */}
      <Handle type="target" position={Position.Left} />
      <p className="font-mono text-[10px] font-semibold uppercase text-muted-foreground">{data.tag}</p>
      <p className="truncate text-xs font-semibold" title={data.title}>{data.title}</p>
      {data.lines?.map((l, i) => (
        <p key={i} className={cn("truncate text-[11px] leading-[14px]", l === "+" ? "text-center font-semibold" : "font-mono")} title={l}
          data-testid="kyp-node-line">{l}</p>
      ))}
      {data.detail && <p className="truncate text-[11px] leading-[14px] text-muted-foreground" title={data.detail} data-testid="kyp-node-detail">{data.detail}</p>}
      {data.kind !== "packing" && <Handle type="source" position={Position.Right} />}
    </div>
  )
}

const nodeTypes = { kyp: KypFlowNodeView }

type KypEdge = Edge<{ route?: EdgeRoute; text?: string }, "kyp">

/**
 * Edge drawn along its computed route (K018): a line that jumps over a layer goes around the nodes in between,
 * and lines to one node end at different points. The route is recomputed while a node is dragged.
 */
function KypFlowEdgeView({ id, data, markerEnd }: EdgeProps<KypEdge>) {
  const route = data?.route
  if (!route) return null
  return (
    <>
      <BaseEdge id={id} path={route.d} markerEnd={markerEnd} data-testid={`kyp-edge-${route.kind}`} />
      {data?.text && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute rounded bg-background px-1 text-[11px] font-semibold"
            style={{ transform: `translate(-50%, -50%) translate(${route.labelX}px, ${route.labelY}px)` }}
          >
            {data.text}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

const edgeTypes = { kyp: KypFlowEdgeView }

/** The value after it stayed unchanged for `ms` (the first value is returned at once). */
function useSettled<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return v
}

export function KypFlowChart({ state: liveState, materialTypes, processTypes, readOnly, serverNames, onPositionsChange }: KypFlowChartProps) {
  // The chart follows typing in the editor with a short delay, so a keystroke never waits for the canvas.
  const state = useSettled(liveState, 250)
  const flow = buildKypFlow(state, { materialTypes, processTypes, serverNames })
  // Only the chart's own data matters: typing in an unrelated field must not re-render the canvas
  // (it is the heavy part of the editor), so the canvas gets a copy that changes only with the content.
  const key = JSON.stringify([flow.nodes, flow.edges])
  const [stable, setStable] = useState({ key, nodes: flow.nodes, edges: flow.edges })
  if (stable.key !== key) setStable({ key, nodes: flow.nodes, edges: flow.edges })
  // The latest callback without re-rendering the canvas when the parent passes a new function.
  const cb = useRef(onPositionsChange)
  useEffect(() => {
    cb.current = onPositionsChange
  })
  const onMove = useCallback((p: FlowPositions) => cb.current?.(p), [])
  const onArrange = () => cb.current?.(autoArrangePositions(state.materials, state.steps))
  return <KypFlowCanvas nodes={stable.nodes} edges={stable.edges} readOnly={readOnly} onMove={onMove} onArrange={onArrange} />
}

interface CanvasProps {
  nodes: KypFlowNode[]
  edges: KypFlowEdge[]
  readOnly: boolean
  onMove: (p: FlowPositions) => void
  onArrange: () => void
}

const KypFlowCanvas = memo(function KypFlowCanvas({ nodes: flowNodes, edges: flowEdges, readOnly, onMove, onArrange }: CanvasProps) {
  const { resolvedTheme } = useTheme()
  const built = useMemo(() => {
    const nodes: KypNode[] = flowNodes.map((n) => ({
      id: n.id, type: "kyp", position: n.position, data: n.data, width: n.width, height: n.height,
      draggable: !readOnly, connectable: false, deletable: false,
    }))
    return { nodes }
  }, [flowNodes, readOnly])

  const [nodes, setNodes, onNodesChange] = useNodesState<KypNode>(built.nodes)
  // Routes follow the live node positions, so a dragged node takes its lines along.
  const edges = useMemo(() => {
    const rects = new Map(
      nodes.map((n) => [n.id, { x: n.position.x, y: n.position.y, w: n.width ?? n.measured?.width ?? 0, h: n.height ?? n.measured?.height ?? 0 }]),
    )
    const routes = routeKypEdges(rects, flowEdges)
    return flowEdges.map<KypEdge>((e) => ({
      id: e.id, source: e.source, target: e.target, type: "kyp", selectable: false,
      markerEnd: { type: MarkerType.ArrowClosed },
      data: { route: routes.get(e.id), text: e.label },
    }))
  }, [nodes, flowEdges])
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setNodes(built.nodes)
  }, [built, setNodes])

  const onDragStop = useCallback(
    (_e: unknown, node: Node) => {
      if (!readOnly) onMove({ [node.id]: { x: node.position.x, y: node.position.y } })
    },
    [readOnly, onMove],
  )

  return (
    <div className="h-[560px] rounded border bg-background" data-testid="kyp-flow-chart">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={onDragStop}
        colorMode={resolvedTheme === "dark" ? "dark" : "light"}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={!readOnly}
        nodesConnectable={false}
        elementsSelectable={false}
      >
        {!readOnly && (
          <Panel position="top-right">
            <Button type="button" size="sm" variant="outline" onClick={onArrange} title="Lay out every node again">
              <LayoutGrid className="mr-1 h-4 w-4" /> Auto arrange
            </Button>
          </Panel>
        )}
        <Background gap={24} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
})
