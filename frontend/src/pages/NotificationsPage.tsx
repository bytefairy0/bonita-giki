import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Bell, CheckCheck, ChevronRight, LoaderCircle } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { FilterTabs } from '@/components/common/FilterTabs'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount } from '@/features/notifications/queries'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { AppNotification } from '@/types/support'

/** One inbox for every role. Messages are in-app only (delivery is simulated). */
export default function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const notifications = useNotifications(unreadOnly, page)
  const unread = useUnreadCount()
  const markRead = useMarkRead()
  const markAll = useMarkAllRead()
  const navigate = useNavigate()

  const open = (item: AppNotification) => {
    if (!item.is_read) markRead.mutate(item.id)
    if (item.link) navigate(item.link)
  }

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <PageHeader
        eyebrow="Updates"
        title="Notifications"
        description="Updates about your requests. These live in the app only; nothing is sent by SMS or email."
        actions={
          <Button variant="outline" onClick={() => markAll.mutate()} disabled={markAll.isPending || !unread.data?.unread}>
            {markAll.isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <CheckCheck aria-hidden="true" />}
            Mark all as read
          </Button>
        }
      />
      <FilterTabs
        label="Show notifications"
        value={unreadOnly ? 'unread' : 'all'}
        onChange={(value) => {
          setUnreadOnly(value === 'unread')
          setPage(1)
        }}
        options={[
          { value: 'all', label: 'All' },
          { value: 'unread', label: `Unread${unread.data?.unread ? ` (${unread.data.unread})` : ''}` },
        ]}
      />

      {notifications.isPending ? (
        <LoadingBlock label="Loading notifications…" />
      ) : notifications.isError ? (
        <ErrorBlock error={notifications.error} onRetry={() => void notifications.refetch()} />
      ) : notifications.data.results.length === 0 ? (
        <EmptyState icon={Bell} title={unreadOnly ? 'You’re all caught up' : 'No notifications yet'}>
          {unreadOnly ? 'No unread notifications.' : 'Updates about your requests will appear here.'}
        </EmptyState>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {notifications.data.results.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => open(item)}
                  className={cn(
                    'group flex w-full items-start gap-4 rounded-3xl p-5 text-left shadow-soft transition focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none',
                    item.is_read ? 'bg-brand-surface/70' : 'bg-brand-surface ring-2 ring-brand-yellow/60',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn('mt-2 size-2.5 shrink-0 rounded-full', item.is_read ? 'bg-transparent' : 'bg-brand-brown')}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className={cn('font-semibold', item.is_read && 'text-muted-foreground')}>
                      {!item.is_read && (
                        <>
                          <span className="mr-2 rounded-full bg-brand-yellow px-2 py-0.5 text-xs font-bold text-brand-brown-dark">New</span>{' '}
                        </>
                      )}
                      {item.title}
                    </span>
                    <span className="text-sm">{item.message}</span>
                    <span className="text-xs text-muted-foreground">{formatDateTime(item.created_at)}</span>
                  </span>
                  {item.link && (
                    <ChevronRight className="mt-1 size-5 shrink-0 text-brand-brown-muted" aria-hidden="true" />
                  )}
                </button>
              </li>
            ))}
          </ul>
          {(notifications.data.next || notifications.data.previous) && (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={!notifications.data.previous} onClick={() => setPage((p) => p - 1)}>
                Newer
              </Button>
              <span className="text-sm text-muted-foreground">Page {page}</span>
              <Button variant="outline" size="sm" disabled={!notifications.data.next} onClick={() => setPage((p) => p + 1)}>
                Older
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
