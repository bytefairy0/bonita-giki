import { cn } from '@/lib/utils'

/**
 * Small decorative illustrations. All are aria-hidden and purely visual;
 * colours come from brand tokens via fill/stroke utilities.
 */

const BLOB_PATHS = {
  a: 'M43.2,-58.9C55.5,-49.6,64.6,-36.2,69.1,-21.2C73.6,-6.2,73.5,10.4,67.2,24.2C60.9,38,48.4,49,34.4,57.5C20.4,66,4.9,72,-11.6,71.3C-28.1,70.6,-45.6,63.2,-56.6,50.4C-67.6,37.6,-72.1,19.4,-71.4,1.9C-70.7,-15.6,-64.8,-32.4,-53.6,-42.4C-42.4,-52.4,-25.9,-55.6,-10.4,-61.4C5.1,-67.2,30.9,-68.2,43.2,-58.9Z',
  b: 'M38.9,-51.7C50.1,-45.6,58.6,-33.6,63.9,-19.9C69.2,-6.2,71.3,9.2,66.1,22C60.9,34.8,48.4,45,34.8,53.2C21.2,61.4,6.5,67.6,-9.1,68.1C-24.7,68.6,-41.2,63.4,-51.6,52.5C-62,41.6,-66.3,25,-67.8,8.5C-69.3,-8,-68,-24.4,-60.2,-36.6C-52.4,-48.8,-38.1,-56.8,-24.3,-61.6C-10.5,-66.4,2.8,-68,15.4,-64.5C28,-61,27.7,-57.8,38.9,-51.7Z',
} as const

export function Blob({
  variant = 'a',
  className,
}: {
  variant?: keyof typeof BLOB_PATHS
  className?: string
}) {
  return (
    <svg viewBox="-80 -80 160 160" className={cn('pointer-events-none', className)} aria-hidden="true">
      <path d={BLOB_PATHS[variant]} />
    </svg>
  )
}

/** Four-point sparkle, used sparingly as an accent. */
export function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('pointer-events-none', className)} aria-hidden="true">
      <path d="M12 0c.8 6.4 5.6 11.2 12 12-6.4.8-11.2 5.6-12 12-.8-6.4-5.6-11.2-12-12C6.4 11.2 11.2 6.4 12 0Z" />
    </svg>
  )
}

/** Hand-drawn style underline for a highlighted word. */
export function Squiggle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 12"
      preserveAspectRatio="none"
      className={cn('pointer-events-none', className)}
      aria-hidden="true"
    >
      <path
        d="M2 8c22-6 44-6 66-1s44 5 66 0 44-5 64 1"
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  )
}

/**
 * Decorative QR-like pattern for illustrations only. It encodes nothing and is
 * generated deterministically so it never changes between renders.
 */
export function QrGlyph({ className, size = 21 }: { className?: string; size?: number }) {
  const cells: { x: number; y: number }[] = []
  const isFinder = (x: number, y: number) => {
    const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7
    return inBox(0, 0) || inBox(size - 7, 0) || inBox(0, size - 7)
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (isFinder(x, y)) continue
      // Simple deterministic hash -> roughly half the modules filled.
      const hash = ((x * 73856093) ^ (y * 19349663) ^ (x * y * 83492791)) >>> 0
      if (hash % 7 < 3) cells.push({ x, y })
    }
  }
  const finder = (ox: number, oy: number) => (
    <g key={`${ox}-${oy}`}>
      <rect x={ox + 0.5} y={oy + 0.5} width={6} height={6} rx={1.4} fill="none" strokeWidth={1} className="stroke-current" />
      <rect x={ox + 2} y={oy + 2} width={3} height={3} rx={0.8} className="fill-current" />
    </g>
  )

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cn('pointer-events-none', className)} aria-hidden="true">
      {finder(0, 0)}
      {finder(size - 7, 0)}
      {finder(0, size - 7)}
      {cells.map(({ x, y }) => (
        <rect key={`${x}-${y}`} x={x + 0.1} y={y + 0.1} width={0.8} height={0.8} rx={0.25} className="fill-current" />
      ))}
    </svg>
  )
}
