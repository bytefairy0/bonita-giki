import { Suspense, useState } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import { CloudOff, LoaderCircle } from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { Button } from '@/components/ui/button'
import { AuthProvider } from '@/contexts/AuthContext'
import { useAuth } from '@/hooks/useAuth'
import { createQueryClient } from '@/lib/queryClient'
import { postLoginPath, roleMeta } from '@/lib/roles'
import { ForbiddenPage } from '@/pages/ForbiddenPage'
import type { Role } from '@/types/auth'

/** Root route: makes the data cache and auth state available to every page. */
export function AuthRoot() {
  const [queryClient] = useState(createQueryClient)
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Suspense fallback={<FullPageLoader />}>
          <Outlet />
        </Suspense>
      </AuthProvider>
    </QueryClientProvider>
  )
}

export function FullPageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="grid min-h-svh place-items-center bg-background">
      <div className="flex flex-col items-center gap-4 text-brand-brown">
        <Logo />
        <LoaderCircle className="size-6 animate-spin" aria-hidden="true" />
        <span className="text-sm font-medium">{label}</span>
      </div>
    </div>
  )
}

function ConnectionError() {
  const { refresh } = useAuth()
  return (
    <div role="alert" className="grid min-h-svh place-items-center bg-background px-5">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-brand-sand text-brand-brown">
          <CloudOff className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-semibold">Can’t reach Bonita GIKI</h1>
        <p className="text-muted-foreground">
          The server didn’t respond. Check your connection and try again.
        </p>
        <Button onClick={() => void refresh()}>Try again</Button>
      </div>
    </div>
  )
}

/** Only signed-in users pass; others go to /login and come back afterwards. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullPageLoader label="Checking your session…" />
  if (status === 'error') return <ConnectionError />
  if (status === 'anonymous') {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return <Outlet />
}

/** Only the listed roles pass; others see a 403 page with a way back. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useAuth()
  if (!user) return null // RequireAuth always runs first
  if (!roles.includes(user.role)) return <ForbiddenPage homePath={roleMeta[user.role].homePath} />
  return <Outlet />
}

/** Signed-in users skip the sign-in page and land on their dashboard. */
export function RedirectIfAuthenticated() {
  const { status, user } = useAuth()
  const [searchParams] = useSearchParams()
  if (status === 'loading') return <FullPageLoader />
  // Signing in flips the status while the login page is still mounted, so this
  // guard must honour ?next= too, or it would win the race and go home.
  if (status === 'authenticated' && user) {
    return <Navigate to={postLoginPath(user.role, searchParams.get('next'))} replace />
  }
  return <Outlet />
}
