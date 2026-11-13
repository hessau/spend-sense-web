# SpendSense Financial Components

## Purpose

`@spendsense/financial-components` contains web components with financial meaning. It is built with Material UI and consumes the platform-neutral `@spendsense/design-tokens` package.

The package formats and presents data. It does not fetch data, navigate, persist state, calculate balances, or make financial decisions.

## Provider

Every financial component must be rendered inside `SpendSenseProvider`:

```tsx
<SpendSenseProvider
  locale="es-MX"
  currency="MXN"
  defaultMode="system"
>
  {children}
</SpendSenseProvider>
```

The app must configure its locale and default currency. Individual money values can override the provider currency for multi-currency accounts.

## Money values

Money uses signed integer minor units:

```ts
type Money = {
  amountMinor: number;
  currency?: string;
};
```

Examples:

```text
MXN 86.20 expense  → { amountMinor: -8620, currency: "MXN" }
JPY 1,200 income   → { amountMinor: 1200, currency: "JPY" }
KWD 12.345 expense → { amountMinor: -12345, currency: "KWD" }
```

Components derive the number of fraction digits from `Intl.NumberFormat`. They reject non-integer and unsafe values rather than rounding silently.

## Components

### AmountDisplay

Formats a `Money` value using the provider configuration.

Use it for transaction amounts, balances, card values, and summaries. Its `tone` can be `auto`, `income`, `expense`, `transfer`, or `neutral`. The automatic tone derives income or expense styling from the sign.

### TransactionRow

Displays a merchant, date, amount, category, account label, recurring marker, and posting status. It supports compact, selected, loading, disabled, and interactive states.

Pass an `onClick` callback to make the row keyboard- and pointer-interactive. The component does not navigate on its own.

### CategoryChip

Displays a category with a required text label and an optional icon. Tones are semantic and never replace the text label.

Use it for category identification and lightweight filtering. Use MUI `Chip` directly for generic tags that do not carry financial meaning.

### StatCard

Displays one summary value with optional context, trend, icon, and action. The value is supplied as content so it can contain `AmountDisplay`, a percentage, or another correctly formatted metric.

Use MUI `Card` directly for generic surfaces. Use `StatCard` when the card represents a financial metric.

### AccountBadge

Identifies cash, checking, savings, credit, loan, or investment accounts. It can show masked final digits and connected, syncing, or disconnected status.

The component never receives or displays full account numbers.

### RecurringStatusBadge

Describes a recurring cadence and active, due-soon, overdue, or paused status. It can format a provided next-occurrence `Date` using the provider locale.

## Public imports

Product code should import components and types from the package root:

```ts
import {
  AmountDisplay,
  TransactionRow,
  type Money
} from "@spendsense/financial-components";
```

Theme utilities have an explicit secondary export:

```ts
import {
  spendSenseTheme,
  SpendSenseProvider
} from "@spendsense/financial-components/theme";
```

Do not import internal source paths.

## Review requirements

Every component must include Storybook coverage for:

- Light and dark themes
- Loading and disabled states when applicable
- Selected and interactive states when applicable
- Long content
- Compact or mobile presentation
- Keyboard focus and accessible names

Unit tests must cover formatting, provider requirements, interactions, and invalid input. Storybook accessibility violations are treated as errors.

## Deferred components

Charts, transaction tables, budget cards, loan cards, investment cards, net-worth cards, advanced filters, and import workflows are intentionally deferred until their product requirements are defined.

