# SpendSense Responsive Layout Rules

## Decision

SpendSense uses a mobile-first, content-driven responsive system. Smaller screens are not compressed desktop dashboards: content is reordered, grouped, and simplified around the decisions a person needs to make.

The financial product and marketing pages share the same breakpoints, gutters, spacing scale, and content widths. They may use different compositions, but they should always feel like the same product.

## Core principles

- Start with the smallest supported width and add layout complexity as space becomes available.
- Preserve financial meaning at every size. Never hide an amount, currency, account identity, status, or required action just to make a layout fit.
- Reflow content before reducing text size or control size.
- Use responsive containers and grids instead of page-specific pixel positioning.
- Let components respond to the space available to them, not assumptions about a specific device.
- Keep the information hierarchy and semantic color meaning unchanged between breakpoints and themes.
- Use the shared layout tokens. New breakpoints or container widths require a design-system decision.

## Breakpoints

SpendSense uses MUI's standard five breakpoint keys. They are also exported by `@spendsense/design-tokens` for future native implementations and design tooling.

| Key | Width | Behavioral name | Typical use |
| --- | ---: | --- | --- |
| `xs` | 0–599px | Compact | Phones and narrow embedded views |
| `sm` | 600–899px | Comfortable | Large phones, portrait tablets, narrow windows |
| `md` | 900–1199px | Desktop | Persistent navigation and multi-column workflows |
| `lg` | 1200–1535px | Wide | Full dashboards and split marketing layouts |
| `xl` | 1536px and above | Extra wide | More breathing room, never uncontrolled stretching |

Rules:

- Write styles mobile-first: base or `xs` first, then `sm`, `md`, `lg`, and `xl` overrides.
- Breakpoints describe available space, not device names. Do not detect phones or tablets from user agents for layout.
- Prefer CSS and MUI responsive properties. Use JavaScript media queries only when behavior—not styling—must change.
- Do not add one-off breakpoints inside a page. If a component has an unusual constraint, use a container query or allow its internal layout to wrap naturally.

## Layout tokens

```text
breakpoint.xs: 0px
breakpoint.sm: 600px
breakpoint.md: 900px
breakpoint.lg: 1200px
breakpoint.xl: 1536px

gutter.xs: 16px
gutter.sm: 24px
gutter.md: 32px
gutter.lg: 40px
gutter.xl: 48px

columns.xs: 4
columns.sm: 8
columns.md: 12
columns.lg: 12
columns.xl: 12

grid-gap.xs: 16px
grid-gap.sm: 24px
grid-gap.md: 24px
grid-gap.lg: 32px
grid-gap.xl: 32px
```

These values live in `packages/design-tokens/src/layout.ts` and use the existing 4px spacing foundation.

## Content widths

Every page should select the narrowest container that suits its content.

| Container | Maximum width | Use for |
| --- | ---: | --- |
| Reading | 680px | Articles, help content, legal text, long explanations |
| Focused | 720px | Forms, onboarding, settings, authentication |
| Standard | 1280px | Most product pages and marketing sections |
| Wide | 1440px | Data-dense dashboards and approved wide tables |
| Full bleed | None | Background bands and media; inner content still uses a container |

All containers are `width: 100%`, centered, and use the responsive gutters. Text-heavy content should not grow to the full width of a standard or wide container.

Example with the configured 4px MUI spacing unit:

```tsx
<Box
  sx={{
    width: "100%",
    maxWidth: 1280,
    mx: "auto",
    px: { xs: 4, sm: 6, md: 8, lg: 10, xl: 12 }
  }}
>
  {children}
</Box>
```

The planned `PageContainer` foundation component should own this behavior so pages do not repeat these values.

## Grid rules

- Use 4 columns at `xs`, 8 at `sm`, and 12 from `md` upward.
- Use the responsive grid-gap tokens; do not create narrow gaps to force extra cards into a row.
- At `xs`, primary cards and panels span all 4 columns.
- At `sm`, summary cards can use 4 of 8 columns, while workflows and transaction lists remain full width.
- At `md`, common dashboard layouts are 8/4 for primary and supporting content or 6/6 for equal content.
- At `lg` and `xl`, summary cards may use 3 of 12 columns. The page container limits line length and prevents excessive spreading.
- Grid items must be allowed to shrink with `min-width: 0`; long merchant names or account labels must not force page-level overflow.
- Reorder content only when the reading and keyboard focus order remain logical.

Horizontal page scrolling is not allowed. An approved table, timeline, or chart may have its own clearly bounded horizontal scroll area.

## App shell and navigation

### Below `md`

- Use a compact top app bar and mobile navigation.
- Show three to five primary destinations in bottom navigation when appropriate; put secondary destinations in a menu or drawer.
- Keep the current account or workspace context visible near the page title.
- Mobile navigation must respect device safe areas in the future native application.
- Page content must include enough bottom padding that fixed navigation does not cover the final action or transaction.

### At `md` and above

- Use a persistent sidebar, approximately 240px wide at `md` and 256px at `lg` and above.
- Keep the sidebar width stable while the main content container grows.
- Use the top bar for page context, search, synchronization status, and account actions—not duplicate primary navigation.
- Collapsing the sidebar is optional and should never be required for standard content to fit.

Marketing navigation collapses into a menu below `md`. The primary marketing call to action remains visible or becomes the first action in the menu.

## Page composition

### Page headers

- At `xs`, stack title, supporting text, filters, and actions vertically.
- At `sm`, actions may sit beside the title if neither side becomes cramped.
- Allow button groups to wrap. A primary action may become full width on compact screens.
- Keep breadcrumbs only when they aid orientation; never squeeze them onto one truncated line.

### Vertical rhythm

```text
Page top/bottom padding:
  xs: 24px
  sm: 32px
  md: 40px
  lg+: 48px

Product section gap:
  xs: 32px
  sm: 40px
  md+: 48px

Marketing section gap:
  xs: 48px
  sm: 64px
  lg+: 88px
```

Cards in the same group should use grid gaps. Use section spacing only when the content purpose changes.

## Financial content rules

### Amounts

- Never truncate a financial amount, currency symbol, sign, or decimal precision.
- Keep amounts on one line and use tabular or monospaced numerals.
- Let nearby labels wrap or truncate before reducing the amount size.
- Right-align comparable amounts in rows and tables; keep the same alignment at every width.
- For unusually large values, reduce only to the next defined type token and provide the full value to assistive technology and in a tooltip where appropriate.

### Transaction and account lists

- The merchant or transaction label and amount are always visible.
- At `xs`, move date, account, category, and status into one or two secondary metadata lines.
- Hide only redundant metadata. Hidden visible labels still require accessible names where necessary.
- Keep row targets at least 44px high, with 48px preferred for touch-heavy contexts.
- Swipe actions belong to the future native application. Responsive web rows should use explicit menus or buttons.

### Tables

- Prefer a purpose-built list or card layout below `md` when table columns do not fit.
- If tabular comparison is essential, keep the table semantics and provide a bounded horizontal scroll container.
- Keep the identifying column and amount column visible or sticky when practical.
- Never solve overflow by shrinking body text below 14px.
- Put filters above the table at compact sizes and allow them to open in a drawer or sheet.

### Charts

- Use a minimum chart height of 240px on compact screens and 320px from `md` upward.
- Reduce tick density before reducing label size.
- Move legends below charts on narrow screens.
- Every chart requires a text summary and accessible data alternative.

## Forms and overlays

- Forms are one column through `sm`.
- From `md`, independent short fields may share a row. Amounts, account selectors, explanations, and destructive confirmations remain full width.
- Keep labels above controls; do not rely on placeholder text as a label.
- Use at least 16px text in editable fields to avoid mobile browser zoom behavior.
- At `xs`, complex dialogs become full-screen dialogs or bottom sheets. Simple confirmations can remain centered with 16px viewport clearance.
- At `sm`, standard dialogs use a maximum width around 560px; complex flows may use 720px at `md`.
- Sticky action bars must not cover fields, validation messages, or mobile safe areas.

## Touch, pointer, and keyboard behavior

- Primary interactive targets are at least 44×44px; use 48×48px where touch is the dominant input.
- Keep at least 8px between separate compact targets.
- Do not remove hover behavior, but never make hover the only way to reveal required information or actions.
- Focus indicators must remain fully visible and must not be clipped by cards, scroll containers, or sticky headers.
- Responsive reordering must preserve a predictable keyboard and screen-reader sequence.

## Responsive typography

- Body and input text remain 16px at every breakpoint.
- Labels and secondary metadata may use the 14px label token; legal or nonessential captions may use 12px.
- Product page titles use `title-medium` at `xs` and `title-large` from `md`.
- Marketing hero headings use `display-small` at `xs` and `display` from `md`.
- Keep readable text lines around 45–75 characters. Use the reading container or an inner text width rather than stretching copy.
- Test layouts with text expanded by at least 30% for localization and user font settings.

## Marketing layouts

- Heroes are one column below `md`. From `md`, they may use a 5/7 or 6/6 copy-and-visual split.
- Feature and testimonial cards use one column at `xs`, up to two at `sm`, and up to three at `lg`.
- Pricing comparisons remain vertically stacked until each plan can preserve readable features and full-width actions.
- Primary calls to action become full width on compact screens when paired actions would be cramped.
- Full-bleed backgrounds may reach the viewport edge, but copy and controls stay inside the standard container.
- Avoid decorative media that pushes the primary value proposition or call to action below the initial compact viewport.

## Visibility and content priority

Responsive design may change presentation, but not meaning.

Always preserve:

- Financial values and currency
- Account or investment identity
- Income, expense, transfer, and status meaning
- Errors, warnings, and synchronization state
- Primary action and destructive-action consequences

Content that may collapse behind disclosure:

- Repeated explanatory copy
- Secondary filters
- Historical metadata
- Low-priority navigation destinations
- Decorative imagery

When content is hidden visually, verify that the remaining interface still makes sense without it. Do not leave invisible duplicate content in the keyboard or screen-reader order.

## Responsive validation matrix

Every new page and reusable component should be checked at:

| Width | Purpose |
| ---: | --- |
| 320px | Minimum supported compact width |
| 360px | Common small phone width |
| 600px | `sm` boundary |
| 768px | Typical portrait tablet |
| 900px | `md` navigation transition |
| 1024px | Compact desktop or landscape tablet |
| 1280px | Standard container |
| 1440px | Wide dashboard |
| 1536px | `xl` boundary |

Also verify:

- Light and dark themes
- 200% browser zoom
- Keyboard-only use and visible focus
- Long merchant, account, category, and translated labels
- Empty, loading, error, disabled, and selected states
- Large positive and negative financial values
- Portrait and landscape orientation
- No page-level horizontal overflow at 320px

Storybook should include compact, tablet, desktop, long-content, loading, and both-theme examples for layout-sensitive components. Automated accessibility checks remain required.

## Implementation ownership

- `@spendsense/design-tokens` owns breakpoint, gutter, grid, and content-width values.
- The SpendSense MUI theme maps the shared breakpoint values to `theme.breakpoints`.
- The planned `AppShell` and `PageContainer` components will own navigation transitions, container widths, and page gutters.
- Product pages choose documented layout variants; they do not redefine responsive foundations.
- The future native application reuses the hierarchy, spacing intent, and content-priority rules while implementing native navigation and safe-area behavior.
