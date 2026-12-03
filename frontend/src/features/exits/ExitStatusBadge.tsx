import { Badge } from '@/components/ui/badge'
import type { ExitRequest } from '@/types/exits'
import { displayStatus } from './status'

export function ExitStatusBadge({ request, className }: { request: ExitRequest; className?: string }) {
  const { label, tone } = displayStatus(request)
  return (
    <Badge variant={tone} className={className}>
      {label}
    </Badge>
  )
}
