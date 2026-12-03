import { Suspense, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { ExternalLink, LoaderCircle, LogOut, Menu } from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useUnreadCount } from '@/features/notifications/queries'
import { useAuth } from '@/hooks/useAuth'
import { roleMeta, type NavItem } from '@/lib/roles'
import { cn } from '@/lib/utils'

/**
 * Shell for signed-in pages. Calmer than the landing page: same tokens, no
 * decorative motion. Navigation comes from the user's role (UX only — the API
 * enforces access).
 */
export function DashboardLayout() {
  const { user } = useAuth()
  if (!user) return null // guarded by RequireAuth
  const meta = roleMeta[user.role]

  return (
    <div className="min-h-svh bg-background lg:grid lg:grid-cols-[17rem_1fr]">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-full bg-brand-yellow px-5 py-3 font-semibold text-brand-brown-dark focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-svh flex-col border-r border-border bg-brand-surface px-4 py-6 lg:flex">
        <NavLink to={meta.homePath} className="px-3">
          <Logo />
          <span className="sr-only">Dashboard home</span>
        </NavLink>
        <RoleNav items={meta.nav} className="mt-8 flex-1" />
        <UserCard />
      </aside>

      <div className="flex min-w-0 flex-col">
        <MobileTopBar />
        <main id="main-content" tabIndex={-1} className="flex-1 px-5 py-8 outline-none sm:px-8 lg:px-12 lg:py-10">
          <div className="mx-auto max-w-5xl">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  )
}

function PageLoader() {
  return (
    <p role="status" className="flex items-center gap-2 py-10 text-muted-foreground">
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Loading…
    </p>
  )
}

function RoleNav({ items, className, onNavigate }: { items: NavItem[]; className?: string; onNavigate?: () => void }) {
  const unread = useUnreadCount().data?.unread ?? 0
  return (
    <nav aria-label="Dashboard" className={className}>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.to}>
            <NavEntry item={item} onNavigate={onNavigate} unread={item.showsUnread ? unread : 0} />
          </li>
        ))}
      </ul>
    </nav>
  )
}

const navBase =
  'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none'

function NavEntry({ item, onNavigate, unread = 0 }: { item: NavItem; onNavigate?: () => void; unread?: number }) {
  const Icon = item.icon

  if (!item.available) {
    return (
      <span aria-disabled="true" className={cn(navBase, 'cursor-not-allowed text-brand-brown-dark/50')}>
        <Icon className="size-4.5 shrink-0" aria-hidden="true" />
        <span className="flex-1">{item.label}</span>
        <Badge variant="sand">Soon</Badge>
      </span>
    )
  }

  if (item.external) {
    // Django admin pages: full page load, served by the backend.
    return (
      <a href={item.to} className={cn(navBase, 'text-brand-brown-dark hover:bg-brand-sand')}>
        <Icon className="size-4.5 shrink-0" aria-hidden="true" />
        <span className="flex-1">{item.label}</span>
        <ExternalLink className="size-3.5 text-brand-brown" aria-label="opens the admin site" />
      </a>
    )
  }

  return (
    <NavLink
      to={item.to}
      // Overview matches only itself; sections stay highlighted on their sub-pages.
      end={item.to.split('/').length <= 2}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          navBase,
          isActive ? 'bg-brand-brown-dark text-brand-cream' : 'text-brand-brown-dark hover:bg-brand-sand',
        )
      }
    >
      <Icon className="size-4.5 shrink-0" aria-hidden="true" />
      <span className="flex-1">{item.label}</span>
      {unread > 0 && <UnreadBadge count={unread} />}
    </NavLink>
  )
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

function UserCard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState(false)
  if (!user) return null

  const signOut = async () => {
    setSigningOut(true)
    setError(false)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch {
      setError(true)
      setSigningOut(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-brand-sand p-3">
      <div className="flex items-center gap-3">
        <span
          className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-pink font-heading font-semibold text-brand-brown-dark"
          aria-hidden="true"
        >
          {initials(user.full_name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{user.full_name}</p>
          <p className="truncate text-xs text-muted-foreground">{roleMeta[user.role].label}</p>
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={() => void signOut()} disabled={signingOut} className="w-full">
        <LogOut aria-hidden="true" /> {signingOut ? 'Signing out…' : 'Sign out'}
      </Button>
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          Couldn’t sign out. Check your connection and try again.
        </p>
      )}
    </div>
  )
}

function MobileTopBar() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  if (!user) return null
  const meta = roleMeta[user.role]

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-brand-cream/90 px-5 backdrop-blur-md lg:hidden">
      <NavLink to={meta.homePath}>
        <Logo />
        <span className="sr-only">Dashboard home</span>
      </NavLink>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Open dashboard menu">
            <Menu className="size-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="flex w-[min(19rem,85vw)] flex-col bg-brand-surface">
          <SheetHeader>
            <SheetTitle className="font-heading text-2xl">{meta.label}</SheetTitle>
            <SheetDescription>Your dashboard sections.</SheetDescription>
          </SheetHeader>
          <RoleNav items={meta.nav} className="flex-1 px-4" onNavigate={() => setOpen(false)} />
          <div className="p-4">
            <UserCard />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  )
}

/** The count is visible and read out as "Notifications 3 unread". */
function UnreadBadge({ count }: { count: number }) {
  return (
    <>
      {' '}
      <span className="grid min-w-6 place-items-center rounded-full bg-brand-yellow px-1.5 text-xs font-bold text-brand-brown-dark">
        {count > 99 ? '99+' : count}
        <span className="sr-only">&nbsp;unread</span>
      </span>
    </>
  )
}
