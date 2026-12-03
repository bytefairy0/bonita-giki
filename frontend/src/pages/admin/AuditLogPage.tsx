import { useState } from 'react'
import { Search, ShieldCheck } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuditLog } from '@/features/admin/queries'
import { formatDateTime } from '@/lib/format'

const ACTIONS = ['', 'auth', 'exit_request', 'guardian', 'gate_pass', 'appointment', 'curfew_alert', 'doctor', 'emergency_notice', 'audit_log']

function metadataText(metadata: Record<string, unknown>) {
  const entries = Object.entries(metadata)
  return entries.length ? entries.map(([k, v]) => `${k}: ${String(v)}`).join(' · ') : '–'
}

export default function AuditLogPage() {
  const [action, setAction] = useState('')
  const [actorInput, setActorInput] = useState('')
  const [actor, setActor] = useState('')
  const [page, setPage] = useState(1)
  const log = useAuditLog({ action, actor, page })

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Administration"
        title="Audit log"
        description="Key actions across the platform. Entries can’t be edited or deleted, and contain no medical details."
      />
      <form
        role="search"
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          setActor(actorInput.trim())
          setPage(1)
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="audit-action" className="text-sm font-semibold">
            Action
          </label>
          <select
            id="audit-action"
            value={action}
            onChange={(e) => {
              setAction(e.target.value)
              setPage(1)
            }}
            className="h-11 rounded-2xl border border-input bg-brand-surface px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20"
          >
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a ? a.replace('_', ' ') : 'All actions'}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="audit-actor" className="text-sm font-semibold">
            Actor email
          </label>
          <Input id="audit-actor" type="search" value={actorInput} onChange={(e) => setActorInput(e.target.value)} className="w-64" />
        </div>
        <Button type="submit" variant="outline">
          <Search aria-hidden="true" />
          Filter
        </Button>
      </form>

      {log.isPending ? (
        <LoadingBlock label="Loading the audit log…" />
      ) : log.isError ? (
        <ErrorBlock error={log.error} onRetry={() => void log.refetch()} />
      ) : log.data.results.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No matching entries" />
      ) : (
        <>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {log.data.count} entr{log.data.count === 1 ? 'y' : 'ies'}
          </p>
          <div role="region" aria-label="Audit log table" tabIndex={0} className="overflow-x-auto rounded-[2rem] bg-brand-surface shadow-soft focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <caption className="sr-only">Audit log entries, newest first</caption>
              <thead className="border-b border-brand-sand text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">When</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Who</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Action</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Target</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {log.data.results.map((entry) => (
                  <tr key={entry.id} className="border-b border-brand-sand/70 align-top last:border-0">
                    <td className="px-5 py-3 whitespace-nowrap">{formatDateTime(entry.created_at)}</td>
                    <td className="px-5 py-3">{entry.actor ? entry.actor.email : <span className="text-muted-foreground">System / guardian link</span>}</td>
                    <td className="px-5 py-3 font-mono text-xs">{entry.action}</td>
                    <td className="px-5 py-3 font-mono text-xs">
                      {entry.target_type}#{entry.target_id}
                    </td>
                    <td className="px-5 py-3 text-xs text-muted-foreground">{metadataText(entry.metadata)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(log.data.next || log.data.previous) && (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={!log.data.previous} onClick={() => setPage((p) => p - 1)}>
                Newer
              </Button>
              <span className="text-sm text-muted-foreground">Page {page}</span>
              <Button variant="outline" size="sm" disabled={!log.data.next} onClick={() => setPage((p) => p + 1)}>
                Older
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
