import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <section aria-labelledby="not-found-title" className="mx-auto flex max-w-xl flex-col items-start gap-5 px-5 py-24 sm:px-8 md:py-32">
      <p className="font-heading text-7xl font-light text-brand-pink italic" aria-hidden="true">
        404
      </p>
      <h1 id="not-found-title" className="text-display-md font-semibold">
        Page not found
      </h1>
      <p className="text-lg text-muted-foreground">The page you are looking for does not exist or has moved.</p>
      <Button asChild>
        <Link to="/">
          <ArrowLeft /> Back to home
        </Link>
      </Button>
    </section>
  )
}
