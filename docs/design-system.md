# Bonita GIKI — Design System

The single reference for how the interface looks and moves. If you need a value that isn't here,
add it as a token first; don't hard-code it in a component.

## 1. Where things live

| What | File |
|---|---|
| Raw tokens (colours, shadows, type sizes, layout) | `frontend/src/styles/tokens.css` |
| Tailwind theme mapping (`bg-brand-pink`, `text-display-lg`, `shadow-soft`, ...) | `frontend/src/index.css` (`@theme inline`) |
| Class merging, including custom utilities | `frontend/src/lib/utils.ts` (`cn`) |
| Motion presets | `frontend/src/lib/motion.ts` |
| shadcn/ui primitives (button, badge, card, input, label, sheet, tabs, separator) | `frontend/src/components/ui/` |
| Shared building blocks (Reveal, SectionHeading, Logo, decorations) | `frontend/src/components/common/` |
| Layout shell (header, footer, public layout) | `frontend/src/components/layout/` |

**Rule:** hex values appear only in `tokens.css`. Components use the utilities below.

## 2. Colour

| Token | Hex | Utility | Use |
|---|---|---|---|
| `--brand-brown-dark` | `#443025` | `brand-brown-dark`, `primary`, `foreground` | Text, primary buttons, dark sections |
| `--brand-brown` | `#7F5836` | `brand-brown`, `muted-foreground` | Secondary text, eyebrows, icons |
| `--brand-brown-muted` | `#AA7F66` | `brand-brown-muted` | Large accents and borders only |
| `--brand-pink` | `#EC9C9D` | `brand-pink`, `secondary` | Warm highlights, CTA band, brand button |
| `--brand-yellow` | `#F2CF2A` | `brand-yellow`, `accent` | "Approved"/positive states, numerals, accent button |
| `--brand-cream` | `#FFF9F3` | `brand-cream`, `background` | Page background |
| `--brand-surface` | `#FFFFFF` | `brand-surface`, `card` | Cards and raised surfaces |
| `--brand-sand` | `#F5EDE5` | `brand-sand`, `muted` | Quiet panels, hover backgrounds |
| `--status-danger` | `#B3261E` | `destructive` | Errors and the emergency notice only |
| `--status-success` | `#17663A` | `success` | Gate verdict "allow" only (7.0:1 on white) |

### Contrast (WCAG 2.1, calculated)

| Pair | Ratio | Allowed for |
|---|---|---|
| brown-dark on cream | 11.9 : 1 | any text |
| brown on cream / white / sand | 6.0 / 6.3 / 5.4 : 1 | any text |
| brown-dark on pink | 5.8 : 1 | any text |
| brown-dark on yellow | 8.1 : 1 | any text |
| cream on brown-dark (also at 70–75 % opacity) | 11.9 (≥ 6.7) : 1 | any text |
| yellow / pink on brown-dark | 8.1 / 5.8 : 1 | any text |
| danger on white | 6.5 : 1 | any text |
| **brown-muted on cream** | **3.4 : 1** | **large text only (≥ 24 px, or ≥ 19 px bold)** |

Do **not** use translucent brown text (e.g. `text-brand-brown-dark/75`) on pink or yellow: it
drops below 4.5 : 1. Use solid `text-brand-brown-dark` there.

The app has **one light theme**. `dark:` utilities are bound to a `.dark` class that is never
set, so they don't switch on when the operating system is in dark mode.

## 3. Typography

| Role | Font | Utility |
|---|---|---|
| Interface and body | Plus Jakarta Sans (variable) | `font-sans` (default) |
| Headings (`h1`–`h3` automatically) | Fraunces (variable, with italic) | `font-heading` |

Display sizes scale fluidly with the viewport:

| Utility | Range | Use |
|---|---|---|
| `text-display-xl` | 44 → 92 px | The page's single `h1` |
| `text-display-lg` | 36 → 64 px | Statement headings (intro, CTA) |
| `text-display-md` | 28 → 44 px | Section `h2` |

Editorial pattern: one *italic* phrase per heading in `text-brand-brown` (or `text-brand-pink`
on dark backgrounds) carries the emphasis. Eyebrows are `text-xs font-bold uppercase
tracking-[0.2em]`.

## 4. Shape, elevation, spacing

- Radius base `--radius: 1rem`. Cards use `rounded-[2rem]`–`rounded-[2.5rem]`, buttons and chips are pills (`rounded-full`).
- Shadows are brown-tinted: `shadow-soft` (resting) and `shadow-lift` (floating, illustrations).
- Content width `max-w-content` (76 rem) with `px-5 sm:px-8` gutters. Sections use `py-24 md:py-32`.
- Header height is `--header-height` (4.5 rem). Anchor jumps account for it via `scroll-padding-top`.

## 5. Components

**Button** (`components/ui/button.tsx`)
- Variants: `default` (brown), `brand` (pink), `accent` (yellow), `outline`, `secondary`, `ghost`, `destructive`, `link`.
- Sizes: `sm`, `default`, `lg`, `icon`, `icon-sm`.
- Use `asChild` to render a router `<Link>` or an `<a>`. Buttons lift slightly on hover, but only when motion is allowed.

**Badge**: brand variants `pink`, `yellow` and `sand` are added to the shadcn defaults.

**SectionHeading**: eyebrow + `h2` + lead. Takes `align="center"` and `tone="inverted"` (for dark sections). Always pass `id` and point the `<section aria-labelledby>` at it.

**Decorations** (`Blob`, `Sparkle`, `Squiggle`, `QrGlyph`): all `aria-hidden`. `QrGlyph` is purely decorative and encodes nothing; it must never be shown as a scannable pass.

## 6. Motion

Framer Motion (`motion/react`) is the only animation library. GSAP was not needed.

| Pattern | How |
|---|---|
| Section reveal | `<Reveal>` fades and rises 24 px once, at 25 % visibility |
| Staggered lists | `<RevealGroup>` + `<RevealItem>` |
| Hero entrance | Staggered fade-up on load |
| Parallax | Decorative blobs only, via `useScroll` + `useTransform` |
| Scroll story | Exit journey: a CSS `sticky` phone whose screen changes as each step reaches mid-viewport. No scroll hijacking or pinning. |
| Micro-interactions | Button hover lift, floating hero chips |

**Reduced motion:** with `prefers-reduced-motion: reduce`, every movement (translate, parallax,
floating) is removed and only short opacity fades remain. CSS animations and transitions are
also cut to near zero. This is covered by `LandingPage.reducedMotion.test.tsx`.

## 7. Accessibility checklist

- A skip link to `#main-content`, landmarks (`banner`, `main`, `contentinfo`, labelled `nav`s), and one `h1` per page.
- Every landing `<section>` is labelled by its `h2`.
- Role tabs use Radix Tabs (arrow-key navigation, `aria-selected`). The mobile menu is a Radix Dialog (focus trap, Escape closes it, focus returns to the trigger).
- Decorative SVGs and mock screens are `aria-hidden`. Their meaning is always carried by real text alongside them.
- Automated checks: `axe-core` runs in `LandingPage.test.tsx`. Colour contrast is checked by calculation (section 2), because jsdom can't measure rendered colours.

## 8. Dashboards (from Phase 4)

Same tokens, less decoration. No blobs or parallax inside workflows. Use `bg-brand-cream` pages
with `bg-brand-surface` cards, clear status badges (yellow = approved/active, pink = pending,
`destructive` = rejected/expired), and explicit loading, empty and error states.
