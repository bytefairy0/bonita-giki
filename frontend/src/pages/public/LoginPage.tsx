import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, CircleAlert, Eye, EyeOff, LoaderCircle, LogIn } from 'lucide-react'
import { Blob, QrGlyph, Sparkle } from '@/components/common/Decorations'
import { FormField } from '@/components/common/FormField'
import { Logo } from '@/components/common/Logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/hooks/useAuth'
import { postLoginPath } from '@/lib/roles'
import { ApiError } from '@/services/apiClient'

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Enter your password.'),
})

type LoginValues = z.infer<typeof loginSchema>

/** Synthetic demo accounts created by `python manage.py seed_demo` (development only). */
const DEMO_ACCOUNTS = [
  ['Student', 'student.ayesha@demo.bonita.test'],
  ['Warden', 'warden.rose@demo.bonita.test'],
  ['Gate security', 'gate.main@demo.bonita.test'],
  ['MC doctor', 'dr.amna@demo.bonita.test'],
  ['Administrator', 'admin@demo.bonita.test'],
] as const

export function LoginPage() {
  const { login, sessionExpired } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [formError, setFormError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      const user = await login(values)
      navigate(postLoginPath(user.role, searchParams.get('next')), { replace: true })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'invalid_credentials') {
        setFormError('That email and password don’t match an account. Please try again.')
      } else if (error instanceof ApiError && error.code === 'throttled') {
        setFormError('Too many attempts. Please wait a minute before trying again.')
      } else if (error instanceof ApiError && error.code === 'network_error') {
        setFormError('Can’t reach the server. Check your connection and try again.')
      } else {
        setFormError('Something went wrong while signing in. Please try again.')
      }
    }
  })

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[1fr_1.1fr]">
      <BrandPanel />

      <main id="main-content" className="flex flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="rounded-lg lg:invisible">
            <Logo />
            <span className="sr-only">Bonita GIKI home</span>
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <ArrowLeft /> Home
            </Link>
          </Button>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 py-12">
          <div className="flex flex-col gap-3">
            <h1 className="text-display-md font-semibold">Welcome back</h1>
            <p className="text-lg text-muted-foreground">
              Sign in with your campus account. You’ll land on the dashboard for your role.
            </p>
          </div>

          {sessionExpired && !formError && (
            <p role="status" className="rounded-2xl bg-brand-yellow/35 px-4 py-3 text-sm font-medium">
              Your session ended. Please sign in again.
            </p>
          )}

          {formError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {formError}
            </p>
          )}

          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5" aria-label="Sign in">
            <FormField label="Email" error={errors.email?.message}>
              <Input type="email" autoComplete="username" placeholder="you@example.test" {...register('email')} />
            </FormField>

            <FormField label="Password" error={errors.password?.message}>
              {(control) => (
              <div className="relative">
                <Input
                  {...control}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="pr-12"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-brand-brown hover:bg-brand-sand focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              )}
            </FormField>

            <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
              {isSubmitting ? (
                <>
                  <LoaderCircle className="animate-spin" aria-hidden="true" /> Signing in…
                </>
              ) : (
                <>
                  <LogIn aria-hidden="true" /> Sign in
                </>
              )}
            </Button>
          </form>

          {import.meta.env.DEV && (
            <DemoAccounts onPick={(email) => setValue('email', email, { shouldValidate: true })} />
          )}
        </div>
      </main>
    </div>
  )
}

function DemoAccounts({ onPick }: { onPick: (email: string) => void }) {
  return (
    <details className="rounded-2xl bg-brand-sand px-5 py-4 text-sm">
      <summary className="cursor-pointer font-semibold text-brand-brown-dark">Demo accounts (development only)</summary>
      <p className="mt-3 text-muted-foreground">
        Synthetic accounts from <code>seed_demo</code>. The password is the value of{' '}
        <code>DEMO_USER_PASSWORD</code> in <code>backend/.env</code>.
      </p>
      <ul className="mt-3 flex flex-col gap-1.5">
        {DEMO_ACCOUNTS.map(([role, email]) => (
          <li key={email}>
            <button
              type="button"
              onClick={() => onPick(email)}
              className="w-full rounded-xl px-3 py-2 text-left hover:bg-brand-surface focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none"
            >
              <span className="font-semibold">{role}</span>
              <span className="block truncate text-muted-foreground">{email}</span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}

function BrandPanel() {
  return (
    <aside
      aria-hidden="true"
      className="relative isolate hidden overflow-hidden bg-brand-brown-dark p-12 text-brand-cream lg:flex lg:flex-col lg:justify-between"
    >
      <Blob className="absolute -top-32 -right-40 -z-10 size-[30rem] fill-brand-pink/30" />
      <Blob variant="b" className="absolute -bottom-40 -left-32 -z-10 size-[26rem] fill-brand-yellow/20" />
      <Logo inverted />
      <div className="flex max-w-md flex-col gap-6">
        <Sparkle className="size-8 fill-brand-yellow" />
        <p className="font-heading text-5xl leading-tight font-semibold">
          Step out. <span className="italic text-brand-pink">Get care.</span>
        </p>
        <p className="text-lg text-brand-cream/80">
          One calm place for exit passes and the Medical Center, built for the women of GIKI.
        </p>
      </div>
      <div className="flex items-center gap-4 rounded-3xl bg-brand-cream/10 p-4">
        <span className="rounded-2xl bg-brand-cream p-2 text-brand-brown-dark">
          <QrGlyph className="size-14" />
        </span>
        <p className="text-sm text-brand-cream/80">
          Movement and health records are kept apart. Your role decides what you can see.
        </p>
      </div>
    </aside>
  )
}
