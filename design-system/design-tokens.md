# SpendSense Design Tokens

## Final selected direction

SpendSense uses a warm, grounded light theme and a calm forest-inspired dark theme:

```text
Light: Sage, Cream, and Charcoal
Dark:  Forest Night and Sage
```

Both themes share the same semantic roles, typography, spacing, and radius system. Dark mode changes contrast and surface values while preserving the meaning of brand, finance, and status colors.

## Token principles

- Use semantic names such as `color.finance.expense`, not raw color names such as `orange-600`.
- Use the same token role in both themes whenever the meaning is the same.
- Use labels, icons, and text in addition to color for income, expenses, transfers, and statuses.
- Keep dark surfaces tinted rather than pure black to maintain warmth and visual hierarchy.
- Validate all final combinations against WCAG 2.2 AA contrast requirements.

## Color tokens

### Light theme — Sage, Cream, and Charcoal

```text
color.brand.primary:          #4D7C0F
color.brand.secondary:        #84CC16
color.brand.primary-hover:    #3F6212
color.brand.on-primary:       #FFFFFF

color.surface.base:           #FFFBEB
color.surface.raised:         #FFFFFF
color.surface.sunken:         #F5F5F4

color.text.primary:           #1C1917
color.text.secondary:         #57534E
color.text.tertiary:          #78716C
color.text.inverse:           #FFFFFF

color.border.default:         #D6D3D1
color.border.strong:          #A8A29E

color.finance.income:         #15803D
color.finance.expense:        #C2410C
color.finance.transfer:       #0369A1

color.status.success:         #15803D
color.status.warning:         #A16207
color.status.danger:          #B91C1C
color.status.info:            #0369A1
```

### Dark theme — Forest Night and Sage

```text
color.brand.primary:          #A3E635
color.brand.secondary:        #65A30D
color.brand.primary-hover:    #BEF264
color.brand.on-primary:       #101A15

color.surface.base:           #101A15
color.surface.raised:         #17251C
color.surface.sunken:         #0B120E

color.text.primary:           #F5F7F4
color.text.secondary:         #AEBBB1
color.text.tertiary:          #7F8E83
color.text.inverse:           #101A15

color.border.default:         #2B3A30
color.border.strong:          #415447

color.finance.income:         #86EFAC
color.finance.expense:        #FDBA74
color.finance.transfer:       #7DD3FC

color.status.success:         #86EFAC
color.status.warning:         #FCD34D
color.status.danger:          #FDA4AF
color.status.info:            #93C5FD
```

## Typography tokens

Plus Jakarta Sans gives the system a warm, contemporary voice while remaining clear in dashboards and forms. IBM Plex Mono is reserved for amounts, account identifiers, and other values where alignment and precision matter.

```text
font.family.display:      "Plus Jakarta Sans", system-ui, sans-serif
font.family.body:         "Plus Jakarta Sans", system-ui, sans-serif
font.family.mono:         "IBM Plex Mono", ui-monospace, monospace

font.weight.regular:      400
font.weight.medium:       500
font.weight.semibold:     600
font.weight.bold:         700
```

### Type scale

```text
type.caption:       12px / 16px
type.label:         14px / 20px
type.body:          16px / 24px
type.body-large:    18px / 28px
type.title-small:   20px / 28px
type.title-medium:  24px / 32px
type.title-large:   30px / 38px
type.display-small: 38px / 46px
type.display:       48px / 56px
```

Use sentence case for interface labels and headings. Use tabular or monospaced numerals for financial values when alignment matters.

## Spacing tokens

The spacing system uses a 4px base unit. Small values support compact controls and transaction rows; larger values create separation between page sections and marketing content.

```text
space.1:   4px
space.2:   8px
space.3:   12px
space.4:   16px
space.5:   20px
space.6:   24px
space.7:   28px
space.8:   32px
space.10:  40px
space.12:  48px
space.16:  64px
space.22:  88px
```

Recommended usage:

```text
Control padding:       space.3 to space.4
Card padding:          space.5 to space.6
Card gap:              space.4 to space.6
Page section gap:      space.12 to space.16
Marketing section gap: space.16 to space.22
```

## Radius tokens

The rounded shapes support a friendly, non-institutional feel without making the product look childish.

```text
radius.sm:    10px
radius.md:    14px
radius.lg:    18px
radius.xl:    26px
radius.full:  9999px
```

Recommended usage:

```text
Inputs and compact controls: radius.sm
Buttons and standard cards:   radius.md
Large cards and panels:       radius.lg
Hero sections and sheets:     radius.xl
Pills, tags, and avatars:     radius.full
```

## Responsive layout tokens

Shared breakpoint, gutter, grid, and content-width tokens are defined in `packages/design-tokens/src/layout.ts`. Their behavioral rules and usage are documented in `responsive-layout.md`.

Keep responsive values centralized. Product pages and marketing pages should consume these tokens rather than defining page-specific breakpoints or container widths.

## Component mappings

```text
Primary button:
  background: color.brand.primary
  text:       color.brand.on-primary
  hover:      color.brand.primary-hover
  radius:     radius.sm

Secondary button:
  background: color.surface.raised
  text:       color.text.primary
  border:     color.border.default
  radius:     radius.sm

Financial income:
  color: color.finance.income
  icon:  positive or upward indicator
  text:  include an explicit positive amount or label

Financial expense:
  color: color.finance.expense
  icon:  category or downward indicator
  text:  include an explicit negative amount or label

Financial transfer:
  color: color.finance.transfer
  icon:  exchange or directional indicator
  text:  identify both sides when possible
```

## Theme behavior

Light and dark mode should preserve layout, hierarchy, and component states. Only the visual tokens change. Users should not need to relearn where information lives when switching themes.

Dark mode should:

- Use `color.surface.base` for the page background.
- Use `color.surface.raised` for cards, menus, and panels.
- Keep primary actions bright but limited to actions and emphasis.
- Use the lighter finance colors defined for dark mode.
- Preserve visible borders and keyboard focus states.
