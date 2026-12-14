import { statusLabel, type TqmSampleRequestHistoryEntry } from "@/types/finance/tqm-sample-request"

export function StatusTimeline({ entries }: { entries: TqmSampleRequestHistoryEntry[] }) {
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">No history yet.</p>
  return (
    <ol className="space-y-3 border-l pl-4" aria-label="Status history">
      {entries.map((e) => (
        <li key={e.historyId} className="space-y-0.5 text-sm">
          <p className="font-medium">
            {e.action}
            {e.toStatus ? <span className="font-normal text-muted-foreground"> {e.fromStatus ? `${statusLabel(e.fromStatus)} -> ` : "-> "}{statusLabel(e.toStatus)}</span> : null}
            <span className="ml-2 text-xs font-normal text-muted-foreground">rev {e.revision}</span>
          </p>
          <p className="text-xs text-muted-foreground">{e.actorName || e.actorUserId} · {e.createdAt ? new Date(e.createdAt).toLocaleString() : ""}</p>
          {e.note && <p className="whitespace-pre-wrap">{e.note}</p>}
        </li>
      ))}
    </ol>
  )
}
