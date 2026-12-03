import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ClipboardList, Search } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ExitRequestCard } from '@/features/exits/ExitRequestCard'
import { useExitRequests } from '@/features/exits/queries'
import type { ExitListFilters } from '@/types/exits'

const views = {
  pending: { label: 'Needs decision', filters: { status: ['PENDING_WARDEN'] }, empty: 'Nothing waiting for you. Nice.' },
  guardian: { label: 'With guardian', filters: { status: ['PENDING_GUARDIAN'] }, empty: 'No requests are waiting for a guardian.' },
  out: { label: 'Out now', filters: { out: true }, empty: 'Nobody from your hostel is out on a pass.' },
  all: { label: 'All', filters: {}, empty: 'No requests yet.' },
} satisfies Record<string, { label: string; filters: ExitListFilters; empty: string }>
type View = keyof typeof views

function QueueList({ view, q }: { view: View; q: string }) {
  const [page, setPage] = useState(1)
  const requests = useExitRequests({ ...views[view].filters, q, page })

  if (requests.isPending) return <LoadingBlock label="Loading requests…" />
  if (requests.isError) return <ErrorBlock error={requests.error} onRetry={() => void requests.refetch()} />
  const { results, count, next, previous } = requests.data
  if (results.length === 0) {
    return (
      <EmptyState icon={ClipboardList} title={q ? 'No matches' : 'All clear'}>
        {q ? `No requests match “${q}”.` : views[view].empty}
      </EmptyState>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {count} request{count === 1 ? '' : 's'}
      </p>
      <ul className="flex flex-col gap-3">
        {results.map((request) => (
          <li key={request.id}>
            <ExitRequestCard request={request} to={`/warden/requests/${request.id}`} showStudent />
          </li>
        ))}
      </ul>
      {(next || previous) && (
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={!previous} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">Page {page}</span>
          <Button variant="outline" size="sm" disabled={!next} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  )
}

export default function WardenQueuePage() {
  const [params, setParams] = useSearchParams()
  const view: View = (params.get('view') as View) in views ? (params.get('view') as View) : 'pending'
  const q = params.get('q') ?? ''
  const [search, setSearch] = useState(q)

  const update = (changes: Record<string, string>) => {
    const nextParams = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) nextParams.set(key, value)
      else nextParams.delete(key)
    }
    setParams(nextParams, { replace: true })
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Exit assistance" title="Exit requests" description="Requests from students in your hostel." />

      <form
        role="search"
        className="flex max-w-md gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          update({ q: search.trim() })
        }}
      >
        <label htmlFor="queue-search" className="sr-only">
          Search by name, registration number or destination
        </label>
        <Input
          id="queue-search"
          type="search"
          placeholder="Name, reg. no. or destination"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button type="submit" variant="outline" size="icon" aria-label="Search">
          <Search aria-hidden="true" />
        </Button>
      </form>

      <Tabs value={view} onValueChange={(value) => update({ view: value })}>
        <TabsList className="flex-wrap">
          {(Object.keys(views) as View[]).map((key) => (
            <TabsTrigger key={key} value={key}>
              {views[key].label}
            </TabsTrigger>
          ))}
        </TabsList>
        {(Object.keys(views) as View[]).map((key) => (
          <TabsContent key={key} value={key} className="mt-6">
            {/* keyed so paging resets when the search changes */}
            <QueueList key={q} view={key} q={q} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
