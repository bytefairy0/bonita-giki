import { Link } from 'react-router'
import { ArrowLeft, ShieldX } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ForbiddenPage({ homePath }: { homePath: string }) {
  return (
    <section aria-labelledby="forbidden-title" className="flex max-w-xl flex-col items-start gap-5 py-10">
      <span className="grid size-14 place-items-center rounded-full bg-brand-pink/40 text-brand-brown-dark">
        <ShieldX className="size-6" aria-hidden="true" />
      </span>
      <h1 id="forbidden-title" className="text-3xl font-semibold">
        This area isn’t part of your role
      </h1>
      <p className="text-lg text-muted-foreground">
        You’re signed in, but this page belongs to a different role. Your own dashboard has
        everything you can use.
      </p>
      <Button asChild>
        <Link to={homePath}>
          <ArrowLeft /> Go to my dashboard
        </Link>
      </Button>
    </section>
  )
}
