import { useState } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime } from '@/lib/format'
import { ApiError } from '@/services/apiClient'
import type { EmergencyNoticeData } from '@/types/support'
import { FALLBACK_NOTICE } from './fallbackNotice'
import { useUpdateEmergencyNotice } from './queries'

/** Admin form for the emergency notice shown on every healthcare screen. */
export function EmergencyNoticeEditor({ current }: { current: EmergencyNoticeData | null }) {
  const update = useUpdateEmergencyNotice()
  const [title, setTitle] = useState(current?.title ?? FALLBACK_NOTICE.title)
  const [body, setBody] = useState(current?.body ?? FALLBACK_NOTICE.body)
  const [localError, setLocalError] = useState<{ title?: string; body?: string }>({})

  const save = async () => {
    const errors: { title?: string; body?: string } = {}
    if (title.trim().length < 5) errors.title = 'Give the notice a clear title.'
    if (body.trim().length < 20) errors.body = 'Say what students should do.'
    setLocalError(errors)
    if (errors.title || errors.body) return
    try {
      await update.mutateAsync({ title: title.trim(), body: body.trim() })
    } catch {
      // shown below
    }
  }

  const fields = update.error instanceof ApiError ? update.error.fields : undefined
  const general = update.error && !fields ? update.error.message : null

  return (
    <div className="flex flex-col gap-5">
      <FormField label="Title" error={localError.title ?? fields?.title?.[0]}>
        <Input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      </FormField>
      <FormField label="Message" error={localError.body ?? fields?.body?.[0]} hint="Shown to everyone on healthcare screens and the home page.">
        <Textarea rows={4} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} />
      </FormField>
      {general && (
        <p role="alert" className="flex items-center gap-2 rounded-2xl bg-destructive/10 p-3 text-sm font-medium text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {general}
        </p>
      )}
      {update.isSuccess && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-brand-pink/25 p-3 text-sm font-medium text-brand-brown-dark">
          <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
          Notice updated {formatDateTime(update.data.updated_at)}. Everyone sees it now.
        </p>
      )}
      <div>
        <Button onClick={() => void save()} disabled={update.isPending}>
          {update.isPending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          Publish notice
        </Button>
      </div>
    </div>
  )
}
