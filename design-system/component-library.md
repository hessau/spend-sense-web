# SpendSense Core Component Library

## Decision

SpendSense will use **Material UI (MUI)** as the component foundation for the web application.

MUI gives the web product a mature set of accessible React components, responsive utilities, and a theme system that can be customized with SpendSense’s colors, typography, spacing, radius, and light/dark themes.

The future mobile application should use a native component implementation, most likely React Native with React Native Paper. Both platforms should share the SpendSense design tokens and component behavior, but they do not need to share every visual implementation or interaction detail.

## Platform strategy

```text
SpendSense design tokens
        ↓
Shared component contracts and semantic behavior
        ├── Web:    Material UI
        └── Mobile: React Native + React Native Paper
```

### Workspace implementation

```text
apps/web                         Next.js product and marketing frontend
apps/storybook                   Deployable component documentation
packages/design-tokens           Platform-neutral visual tokens
packages/financial-components    MUI financial components for web
```

The package names are `@spendsense/design-tokens` and `@spendsense/financial-components`. Both packages are private workspace packages. The mobile application will consume the token package and implement native components against the same contracts.

### Web

Use MUI for the web dashboard, forms, navigation, tables, dialogs, feedback states, and responsive layout primitives.

### Mobile

Use native mobile patterns where appropriate: touch-sized controls, bottom sheets, swipe actions, mobile navigation, and device-specific behavior.

The mobile app should look like SpendSense, not like a miniature desktop dashboard.

## Theming rules

MUI must always run inside the SpendSense theme provider. Do not use the default MUI visual style directly in product screens.

The MUI theme should map to the finalized tokens in `design-tokens.md`:

```text
SpendSense token                  MUI theme location
--------------------------------------------------------------
color.brand.primary               palette.primary.main
color.brand.primary-hover         palette.primary.dark
color.brand.secondary             palette.secondary.main
color.surface.base                palette.background.default
color.surface.raised              palette.background.paper
color.text.primary                palette.text.primary
color.text.secondary              palette.text.secondary
color.border.default              palette.divider
font.family.body                  typography.fontFamily
spacing tokens                    spacing
radius tokens                     shape.borderRadius / component overrides
```

Finance-specific roles should be added as custom semantic theme variables rather than forcing them into generic success and error colors:

```text
theme.finance.income
theme.finance.expense
theme.finance.transfer
theme.status.warning
theme.status.danger
theme.status.info
```

Use MUI’s theme configuration for global defaults, component variants, and style overrides. Use one-off styling only for genuinely unique cases. Repeated visual decisions belong in the theme or in a reusable SpendSense component.

## Component layers

### Layer 1 — Foundations

- `SpendSenseThemeProvider`
- `AppShell`
- `PageContainer`
- `Stack`
- `Grid`
- `Divider`
- `Typography`
- `Icon`

`AppShell` and `PageContainer` must implement the shared container, gutter, navigation, and breakpoint behavior documented in `responsive-layout.md`.

### Layer 2 — Core interface components

- `Button`
- `IconButton`
- `Link`
- `TextField`
- `Select`
- `Autocomplete`
- `Checkbox`
- `Switch`
- `RadioGroup`
- `DatePicker`
- `Tabs`
- `Chip`
- `Badge`
- `Card`
- `Dialog`
- `Drawer`
- `Menu`
- `Tooltip`
- `Snackbar`
- `Alert`
- `Skeleton`

### Layer 3 — Navigation and page structure

- `Sidebar`
- `MobileNavigation`
- `TopBar`
- `Breadcrumbs`
- `PageHeader`
- `SectionHeader`
- `FilterBar`
- `Pagination`
- `SettingsNavigation`

### Layer 4 — Data display

- `DataTable`
- `StatCard`
- `MetricValue`
- `ProgressBar`
- `EmptyState`
- `ErrorState`
- `LoadingState`
- `TrendIndicator`
- `ChartContainer`
- `Legend`

### Layer 5 — SpendSense financial components

These components should be owned by SpendSense rather than used directly from MUI. MUI provides their primitives; SpendSense defines their meaning, states, and presentation.

The first implemented set is:

- `AmountDisplay`
- `TransactionRow`
- `CategoryChip`
- `StatCard`
- `AccountBadge`
- `RecurringStatusBadge`

The next phase may add transaction tables, account selectors, filters, budget cards, loan cards, investment cards, net-worth cards, charts, and import workflows.

## Component contract

Every reusable component should define:

- Purpose
- When to use it
- When not to use it
- Required and optional properties
- Visual variants
- Responsive behavior
- Loading state
- Empty state
- Error state
- Disabled state
- Hover, focus, pressed, and selected states
- Keyboard behavior
- Mobile adaptation
- Accessibility requirements

## Financial component rules

### Amounts

- Use a consistent currency and number format.
- Align financial values consistently in tables.
- Use a minus sign for expenses instead of relying only on red or orange.
- Make the currency and period clear when the value could be ambiguous.
- Use the mono font for dense financial values when alignment improves scanning.

### Categories

- Categories need a text label and may include an icon or color.
- Color must not be the only way to identify a category.
- User-created categories should inherit the same visual rules as built-in categories.

### Charts

- Use the finalized finance colors consistently across every chart.
- Always provide legends, labels, or accessible summaries.
- Do not use a chart when a simple metric or comparison is clearer.
- Support reduced motion and non-animated fallbacks.

## Responsive behavior

The same component should have a clear desktop and mobile adaptation:

```text
Desktop table       → stacked transaction list
Sidebar             → bottom or compact navigation
Dialog              → full-height mobile sheet
Filter bar          → filter button and sheet
Multi-column card   → single-column card
Hover explanation   → tap or inline explanation
```

Responsive changes should preserve hierarchy and meaning, not simply shrink the desktop layout.

## Accessibility standard

All components should target WCAG 2.2 AA and support:

- Keyboard navigation
- Visible focus states
- Screen-reader labels
- Sufficient color contrast
- Touch targets appropriate for mobile
- Reduced-motion preferences
- Clear error recovery
- Color-independent status communication

## Naming and ownership

Use MUI components directly for generic primitives when the default behavior is appropriate. Create a SpendSense wrapper when the component has product-specific meaning, styling, analytics, or accessibility requirements.

```text
MUI Button              → generic button primitive
SpendSensePrimaryButton → branded product action
MUI Card                → generic surface
SpendingSummaryCard     → financial product component
```

Product components should expose a small, intentional API. Screens should not need to know how the component is built internally.

## Initial implementation order

1. Maintain the light and dark values in `@spendsense/design-tokens`.
2. Map the shared tokens into the MUI theme in `@spendsense/financial-components`.
3. Develop and review all financial components through Storybook.
4. Consume financial components only through the package’s public exports.
5. Record mobile adaptations alongside each component before starting the mobile app.

See `financial-components.md` for the implemented APIs and usage rules.

See `voice-and-accessibility.md` for the shared content, keyboard, screen-reader, contrast, motion, and responsive accessibility requirements.

## Official references

- [Material UI](https://mui.com/material-ui/)
- [Material UI theming](https://mui.com/material-ui/customization/theming/)
- [Material UI component theming](https://mui.com/material-ui/customization/theme-components/)
- [React Native Paper theming](https://callstack.github.io/react-native-paper/docs/guides/theming-with-react-navigation)

## DatePicker

Import `DatePicker` and `DatePickerProps` from `@spendsense/financial-components`. The controlled component uses SpendSense theme colors and typography, a calendar popover and the provider's locale. Storybook examples live under **Foundation / DatePicker**: full date, month/day, empty, bounded, error, disabled, dark and compact layouts.

```tsx
<DatePicker
  label="Statement closing date"
  mode="month-day"
  value={closingDate}
  onChange={setClosingDate}
  required
  helperText="Repeats on this day each month."
/>
```

`value` and `onChange` use `YYYY-MM-DD` calendar dates (or an empty string). `mode="month-day"` hides the year from both the field and calendar; it retains the reference year internally for valid month lengths and date boundaries. The default `mode="date"` includes a year control. `min`/`max` use the same ISO format. Supplying `name` adds the ISO value to form data instead of submitting the localized display label. Callers own required/business validation through `error` and `helperText`.

The calendar supports arrow keys for days/weeks, Home/End for the current week, Page Up/Down for months, Enter for selection and Escape/Cancel without committing. Initial focus moves to the selected or first allowed day; closing restores focus. Optional fields offer Clear. Disabled dates/months cannot be chosen. Date arithmetic uses UTC calendar days to avoid timezone shifts; business billing rules remain in the product layer.

Both onboarding and standalone credit-card setup use month/day mode. Their stored `closing_day` and due-rule API/database contracts are unchanged.
