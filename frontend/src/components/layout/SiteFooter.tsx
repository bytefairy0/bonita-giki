import { Link } from 'react-router'
import { Logo } from '@/components/common/Logo'
import { BackendStatus } from './BackendStatus'
import { publicNavLinks } from './navigation'

export function SiteFooter() {
  return (
    <footer className="bg-brand-brown-dark text-brand-cream">
      <div className="mx-auto grid max-w-content gap-12 px-5 py-16 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-4">
          <Logo inverted />
          <p className="max-w-sm text-sm leading-relaxed text-brand-cream/75">
            Digital exit passes and calmer access to the Medical Center, designed around the women
            students of GIKI.
          </p>
        </div>

        <nav aria-label="Footer">
          <h2 className="font-sans text-xs font-bold tracking-[0.2em] text-brand-yellow uppercase">Explore</h2>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            {publicNavLinks.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="text-brand-cream/80 hover:text-brand-cream hover:underline">
                  {link.label}
                </a>
              </li>
            ))}
            <li>
              <Link to="/login" className="text-brand-cream/80 hover:text-brand-cream hover:underline">
                Sign in
              </Link>
            </li>
          </ul>
        </nav>

        <div>
          <h2 className="font-sans text-xs font-bold tracking-[0.2em] text-brand-yellow uppercase">About</h2>
          <p className="mt-4 text-sm leading-relaxed text-brand-cream/75">
            Software Engineering project, Group 9, GIK Institute of Engineering Sciences and
            Technology.
          </p>
        </div>
      </div>

      <div className="border-t border-brand-cream/15">
        <div className="mx-auto flex max-w-content flex-col gap-3 px-5 py-6 text-xs text-brand-cream/70 sm:px-8 md:flex-row md:items-center md:justify-between">
          <p>
            Academic prototype using synthetic data only. It is not an official GIKI system, does not
            issue real exit permissions and does not give medical advice.
          </p>
          {import.meta.env.DEV && <BackendStatus />}
        </div>
      </div>
    </footer>
  )
}
