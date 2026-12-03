import { useState } from 'react'
import { Link } from 'react-router'
import { Menu } from 'lucide-react'
import { useMotionValueEvent, useScroll } from 'motion/react'
import { Logo } from '@/components/common/Logo'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { useAuth } from '@/hooks/useAuth'
import { roleMeta } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { publicNavLinks } from './navigation'

/** "Sign in", or a shortcut to the dashboard when a session already exists. */
function useAccountLink() {
  const { status, user } = useAuth()
  if (status === 'authenticated' && user) return { to: roleMeta[user.role].homePath, label: 'My dashboard' }
  return { to: '/login', label: 'Sign in' }
}

export function SiteHeader() {
  const account = useAccountLink()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 12))

  return (
    <header
      className={cn(
        'sticky top-0 z-40 h-(--header-height) border-b transition-[background-color,border-color,box-shadow] duration-300',
        scrolled
          ? 'border-border bg-brand-cream/85 shadow-soft backdrop-blur-md'
          : 'border-transparent bg-transparent',
      )}
    >
      <div className="mx-auto flex h-full max-w-content items-center justify-between gap-6 px-5 sm:px-8">
        <Link to="/" className="rounded-lg focus-visible:ring-4 focus-visible:ring-ring/35 focus-visible:outline-none">
          <Logo />
          <span className="sr-only">Bonita GIKI home</span>
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {publicNavLinks.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="rounded-full px-4 py-2 text-sm font-medium text-brand-brown-dark transition-colors hover:bg-brand-sand hover:text-brand-brown-dark focus-visible:ring-4 focus-visible:ring-ring/35 focus-visible:outline-none"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link to={account.to}>{account.label}</Link>
          </Button>
          <MobileMenu />
        </div>
      </div>
    </header>
  )
}

function MobileMenu() {
  const account = useAccountLink()
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[min(20rem,85vw)] bg-brand-cream">
        <SheetHeader>
          <SheetTitle className="font-heading text-2xl">Menu</SheetTitle>
          <SheetDescription>Explore GIKI for Women.</SheetDescription>
        </SheetHeader>
        <nav aria-label="Mobile" className="px-4">
          <ul className="flex flex-col gap-1">
            {publicNavLinks.map((link) => (
              <li key={link.href}>
                <SheetClose asChild>
                  <a
                    href={link.href}
                    className="block rounded-2xl px-4 py-3 text-lg font-medium hover:bg-brand-sand focus-visible:ring-4 focus-visible:ring-ring/35 focus-visible:outline-none"
                  >
                    {link.label}
                  </a>
                </SheetClose>
              </li>
            ))}
          </ul>
          <SheetClose asChild>
            <Button asChild className="mt-6 w-full">
              <Link to={account.to}>{account.label}</Link>
            </Button>
          </SheetClose>
        </nav>
      </SheetContent>
    </Sheet>
  )
}
