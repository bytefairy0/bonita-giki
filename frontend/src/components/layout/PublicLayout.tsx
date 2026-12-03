import { domAnimation, LazyMotion } from 'motion/react'
import { Outlet, ScrollRestoration } from 'react-router'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/**
 * Shell for public (not signed-in) pages: skip link, header, content, footer.
 * LazyMotion + `m.*` components load only Motion's DOM animation features,
 * which keeps the bundle smaller. `strict` makes any stray `motion.*` fail loudly.
 */
export function PublicLayout() {
  return (
    <LazyMotion features={domAnimation} strict>
      <div className="flex min-h-svh flex-col overflow-x-clip">
        <a
          href="#main-content"
          className="sr-only z-50 rounded-full bg-brand-yellow px-5 py-3 font-semibold text-brand-brown-dark focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
          <Outlet />
        </main>
        <SiteFooter />
        <ScrollRestoration />
      </div>
    </LazyMotion>
  )
}
