import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { cn } from "@/lib/utils"

/**
 * Brand button (based on shadcn/ui). Pill-shaped, with a small press/hover
 * micro-interaction. Variants map to design tokens only — no raw colours.
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-transparent font-semibold whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-200 outline-none select-none focus-visible:ring-4 focus-visible:ring-ring/35 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-4 aria-invalid:ring-destructive/20 motion-safe:hover:-translate-y-0.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-soft hover:bg-brand-brown",
        brand:
          "bg-brand-pink text-brand-brown-dark shadow-soft hover:bg-[color-mix(in_oklch,var(--brand-pink),var(--brand-brown-dark)_12%)]",
        accent:
          "bg-brand-yellow text-brand-brown-dark shadow-soft hover:bg-[color-mix(in_oklch,var(--brand-yellow),var(--brand-brown-dark)_10%)]",
        outline:
          "border-brand-brown-dark/25 bg-transparent text-foreground hover:border-brand-brown-dark/50 hover:bg-brand-sand",
        secondary: "bg-muted text-foreground hover:bg-brand-sand",
        ghost: "hover:bg-brand-sand hover:text-foreground motion-safe:hover:translate-y-0",
        destructive:
          "bg-destructive text-white hover:bg-[color-mix(in_oklch,var(--destructive),black_12%)] focus-visible:ring-destructive/30",
        link: "rounded-md text-primary underline decoration-brand-pink decoration-2 underline-offset-4 hover:decoration-brand-brown motion-safe:hover:translate-y-0",
      },
      size: {
        default: "h-11 px-5 text-sm",
        sm: "h-9 px-4 text-sm",
        lg: "h-13 px-7 text-base",
        icon: "size-11",
        "icon-sm": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
