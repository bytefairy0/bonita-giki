import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export interface ControlProps {
  id: string
  'aria-invalid'?: true
  'aria-describedby'?: string
}

interface FormFieldProps {
  label: string
  /** Validation message; when present the control is marked aria-invalid. */
  error?: string
  hint?: string
  className?: string
  /**
   * The form control. Either a single element (it receives id + aria props), or
   * a function that places those props on the right element, e.g. an input
   * inside a wrapper with a show/hide button.
   */
  children: ReactElement<Record<string, unknown>> | ((control: ControlProps) => ReactNode)
}

/** Label + control + hint/error, wired together for screen readers. */
export function FormField({ label, error, hint, className, children }: FormFieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  const control: ControlProps = {
    id,
    ...(error ? { 'aria-invalid': true as const } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id} className="font-semibold">
        {label}
      </Label>
      {typeof children === 'function'
        ? children(control)
        : isValidElement(children) && cloneElement(children, { ...control })}
      {hint && !error && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-sm font-medium text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
}
