import { useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react'
import { fetchHealth } from '@/services/healthService'

type BackendState = 'checking' | 'online' | 'offline'

/** Development-only indicator showing whether the API and database respond. */
export function BackendStatus() {
  const [state, setState] = useState<BackendState>('checking')

  useEffect(() => {
    let cancelled = false
    fetchHealth()
      .then((health) => !cancelled && setState(health.status === 'ok' ? 'online' : 'offline'))
      .catch(() => !cancelled && setState('offline'))
    return () => {
      cancelled = true
    }
  }, [])

  const content = {
    checking: { icon: <LoaderCircle className="size-3.5 animate-spin" />, text: 'Checking backend…' },
    online: { icon: <CircleCheck className="size-3.5" />, text: 'Backend and database connected' },
    offline: { icon: <CircleAlert className="size-3.5" />, text: 'Backend unreachable' },
  }[state]

  return (
    <p role="status" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-cream/10 px-3 py-1">
      {content.icon}
      <span>Dev: {content.text}</span>
    </p>
  )
}
