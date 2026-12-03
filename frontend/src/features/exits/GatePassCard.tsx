import { QRCodeSVG } from 'qrcode.react'
import { Badge } from '@/components/ui/badge'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { formatDateTime } from '@/lib/format'
import type { ExitRequest } from '@/types/exits'
import { useGatePass } from './queries'
import { passStatusMeta } from './status'

/**
 * The student's QR gate pass. The QR holds only a random signed token: the
 * guard's screen fetches identity details from the server after scanning.
 */
export function GatePassCard({ request }: { request: ExitRequest }) {
  const pass = useGatePass(request.id, true)

  if (pass.isPending) return <LoadingBlock label="Loading your gate pass…" />
  if (pass.isError) return <ErrorBlock error={pass.error} onRetry={() => void pass.refetch()} />

  const meta = passStatusMeta[pass.data.status]
  return (
    <section
      aria-labelledby="gate-pass-title"
      className="relative overflow-hidden rounded-[2rem] bg-brand-brown-dark p-6 text-white shadow-lift sm:p-8"
    >
      <span aria-hidden="true" className="absolute -top-16 -right-16 size-48 rounded-full bg-brand-pink/30" />
      <span aria-hidden="true" className="absolute -bottom-20 -left-10 size-40 rounded-full bg-brand-yellow/20" />
      <div className="relative flex flex-col items-center gap-5 text-center">
        <div className="flex flex-col items-center gap-2">
          <h2 id="gate-pass-title" className="text-2xl font-semibold text-white">
            Gate pass
          </h2>
          <Badge variant={meta.tone === 'outline' ? 'sand' : meta.tone}>{meta.label}</Badge>
        </div>
        <div className="rounded-3xl bg-white p-4">
          <QRCodeSVG
            value={pass.data.qr_payload}
            size={208}
            level="M"
            title="QR code for your gate pass"
            className="block size-52"
          />
        </div>
        <div>
          <p className="text-sm text-white/80">Can’t scan? Tell the guard this code</p>
          <p className="mt-1 font-mono text-3xl font-bold tracking-[0.25em] text-brand-yellow">{pass.data.short_code}</p>
        </div>
        <dl className="grid w-full grid-cols-2 gap-4 rounded-2xl bg-white/10 p-4 text-left text-sm">
          <div>
            <dt className="text-white/80">Valid from</dt>
            <dd className="font-semibold">{formatDateTime(pass.data.valid_from)}</dd>
          </div>
          <div>
            <dt className="text-white/80">Leave before</dt>
            <dd className="font-semibold">{formatDateTime(pass.data.valid_until)}</dd>
          </div>
        </dl>
        <p className="text-xs text-white/80">Keep this private. Anyone with this code could try to use your pass.</p>
      </div>
    </section>
  )
}
