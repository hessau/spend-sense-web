# SpendSense Voice and Accessibility Guidelines

## Purpose

SpendSense helps people understand money that can feel private, stressful, or complicated. Our voice should lower the effort of understanding without lowering the seriousness of the information.

Accessibility is part of the product quality bar, not a later polish step. A clear message that cannot be read, focused, translated, heard, or completed is not clear enough.

## Voice

SpendSense has one consistent voice across the product, help content, notifications, onboarding, and marketing:

- Calm: reduce stress and avoid unnecessary urgency.
- Clear: use plain words, specific amounts, and direct next steps.
- Respectful: describe information and choices without judging behavior.
- Capable: make complex financial relationships understandable.
- Transparent: explain what happened, why it matters, and what the person can control.
- Encouraging: support progress without pretending every financial situation is easy.

The voice stays consistent. The tone adapts to the situation.

| Situation | Tone | Example |
| --- | --- | --- |
| Everyday tracking | Calm and concise | “You spent $86.20 on groceries.” |
| Helpful insight | Curious and useful | “Groceries were higher this month. Review the three largest purchases.” |
| Warning | Clear and proportionate | “Your rent payment is due in 3 days.” |
| Error | Direct and supportive | “We couldn’t sync this account. Try again or reconnect it.” |
| Sensitive or destructive action | Serious and explicit | “Removing this account deletes its imported transactions from SpendSense.” |
| Success | Warm but restrained | “Account connected. Your transactions will appear as they sync.” |

## Voice principles in practice

### Describe, do not judge

Describe the financial state before suggesting an action. Avoid language that implies a person is good or bad because of their finances.

| Prefer | Avoid |
| --- | --- |
| “You spent more on dining this month.” | “You overspent on dining.” |
| “This payment is due soon.” | “You are falling behind.” |
| “3 transactions need a category.” | “Your transactions are a mess.” |
| “Your balance is below the threshold you set.” | “Your balance is dangerously low.” |
| “Review this recurring payment.” | “You forgot about this subscription.” |
| “We need your attention to reconnect this account.” | “Account connection failed.” |

Use stronger language only when the consequence is genuinely urgent, legally required, or explicitly configured by the person.

### Make the next step obvious

Useful interface copy usually answers three questions:

1. What happened?
2. What does it mean?
3. What can I do next?

Example:

```text
What happened:  Your bank connection needs to be renewed.
Why it matters: New transactions will not appear until it is reconnected.
Next step:     Reconnect account
```

Do not make the button carry all the meaning. “Continue” and “Fix” are acceptable only when the surrounding text makes the action unambiguous.

### Be concise, not abrupt

- Lead with the important information.
- Use one idea per sentence.
- Prefer familiar verbs: `connect`, `review`, `change`, `remove`, `pause`, `categorize`.
- Use sentence case for headings, labels, buttons, and messages.
- Use active voice when it clarifies responsibility: “SpendSense couldn’t sync the account.”
- Avoid exclamation marks by default, especially for financial alerts.
- Avoid all caps, unexplained abbreviations, slang, sarcasm, and financial jargon.
- Do not use “simply,” “just,” or “obviously” to describe a difficult action.

### Explain recommendations

Recommendations should be explainable and reversible. State the signal that produced the suggestion and offer a choice.

```text
Your electricity bill has appeared on the 12th for the last 4 months.
Mark it as recurring?

[Mark as recurring] [Not now]
```

Never present an inference as a fact. Use “looks like,” “may,” or “based on” when the information is incomplete.

## Financial language

Use the same terms across navigation, components, documentation, and support.

| Term | Meaning and usage |
| --- | --- |
| Spending | Money leaving an account for a purchase or expense. Use instead of “consumption.” |
| Income | Money entering an account or household. |
| Transfer | Money moving between accounts owned or managed by the person. Do not count it as income or spending. |
| Recurring expense | A payment expected to repeat on a schedule. |
| Upcoming | A future event with a known or estimated date. |
| Needs attention | A state requiring review without implying blame or failure. |
| Available | The amount currently available under the selected account or calculation context. Always explain the context when ambiguous. |
| Net worth | Assets minus liabilities at a stated point in time. Do not imply that it measures a person’s worth. |
| Investment value | The current displayed value of an investment holding or account, with the as-of time where relevant. |
| Loan balance | The remaining amount owed under the selected loan context. |

Avoid using `balance`, `available`, `return`, or `total` without a nearby label or period when more than one interpretation is possible.

## Amount, date, and status copy

- Use the user’s configured locale and currency. Never assemble currency strings manually.
- Preserve the sign in both visual and accessible representations. A negative expense must not rely only on a red or orange color.
- Show the period or comparison when a number could be misread: “$2,450 this month” or “8.2% more than July.”
- Use exact dates for important commitments and relative language only as supporting context: “Due September 12, in 3 days.”
- Include the time zone when a date boundary or scheduled transfer could affect the person.
- Use text alongside icons and color for income, expense, transfer, warning, and connection states.
- Avoid ambiguous status labels such as `active` without a subject. Prefer “Recurring payment active.”

For screen readers, an amount should have a complete accessible context when the visual context is not sufficient. For example, a transaction amount may be announced as “Expense, minus 86 pesos and 20 centavos, Mexican pesos,” using locale-aware formatting rather than hard-coded English text.

## Content patterns

### Empty states

Explain what is empty, why that may be the case, and the next useful action.

```text
No recurring expenses yet
Add a recurring payment to see upcoming commitments in one place.

[Add recurring expense]
```

Do not use “Nothing here” without context or a path forward.

### Loading states

Tell people what is loading when the wait is meaningful. Skeletons must preserve the approximate final layout and must not be the only indication of progress for screen readers.

```text
Loading your recent transactions
```

Do not imply that data is missing or zero while it is still loading.

### Errors

Use the pattern: what happened, effect, recovery.

```text
We couldn’t import transactions from this account.
Your existing SpendSense data is safe. Try again or reconnect the account.

[Try again] [Reconnect account]
```

Errors should be announced to assistive technology when they appear, but not repeatedly announced on every render.

### Warnings

Use warning language only for a meaningful decision or consequence. State the date, threshold, or impact when available.

```text
Your rent payment is due September 1.
You have $420 available in this account.
```

Avoid red styling for every warning. Use the semantic status color that matches the severity and pair it with text.

### Destructive actions

Name the action and its consequence. Do not hide destructive actions behind vague labels.

```text
Remove “Everyday card”?
New transactions from this account will stop syncing. Imported transactions already saved in SpendSense will remain.

[Remove account] [Keep account]
```

## Accessibility standard

SpendSense targets WCAG 2.2 AA for the web product and carries the same interaction intent into the future native application.

### Structure and semantics

- Use semantic HTML and native controls before adding ARIA.
- Keep one clear `h1` per page and maintain a logical heading hierarchy.
- Use landmarks such as `header`, `nav`, `main`, and `footer` to describe page structure.
- Every interactive element needs an accessible name, role, value, and state.
- Do not use a `div` or `span` as a button when a native button is appropriate.
- Preserve meaningful reading and focus order when responsive layouts reflow.
- Give icon-only actions a visible tooltip on pointer interfaces and an accessible name at all times.
- Do not duplicate a visible label with a second confusing accessible label.

### Keyboard and focus

- All functionality must be available without a pointer.
- Use a logical tab sequence; do not use positive `tabindex` values.
- Focus indicators must be visible in both light and dark themes and must not depend on color alone.
- Focus must not be clipped by cards, sticky headers, dialogs, or horizontal scroll areas.
- Dialogs and drawers must move focus into the surface, trap focus while open, and restore focus when closed.
- Escape should close dismissible overlays without losing the user’s place.
- Custom interactive rows must support Enter and Space consistently and expose their callback state.

### Color and contrast

- Normal text must meet at least 4.5:1 contrast against its background.
- Large text must meet at least 3:1 contrast.
- Meaningful icons, borders, focus indicators, and other non-text UI must meet at least 3:1 against adjacent colors.
- Never communicate income, expense, transfer, warning, or error through color alone.
- Test every semantic finance color in both light and dark themes, including disabled and selected states.
- Do not use opacity to create disabled text that becomes unreadable.

### Forms and validation

- Every field needs a persistent visible label; placeholders are examples, not labels.
- Group related controls with `fieldset` and `legend` where appropriate.
- Associate help text and errors programmatically with the control.
- Identify the invalid field, explain the problem in plain language, and state how to fix it.
- Preserve entered values when validation fails unless there is a security reason not to.
- Do not require memory, color perception, or a precise drag gesture to complete a financial action.
- Use locale-aware input and formatting for currencies, dates, decimals, and negative values.

### Screen readers and announcements

- Announce important changes such as sync completion, connection errors, and saved settings through a restrained live region.
- Do not announce every transaction, animation, or visual refresh.
- Loading regions need a meaningful label such as “Loading recent transactions.”
- Status icons must have text or an accessible label; decorative icons should be hidden from assistive technology.
- Tables need captions or accessible names, clear headers, and relationships between headers and cells.
- Charts need a text summary and a data table or equivalent accessible alternative.
- Do not expose sensitive account information in a redundant announcement when the visible context already provides it.

### Motion and time

- Respect `prefers-reduced-motion` and provide a non-animated state.
- Motion must not be the only way to understand a change.
- Avoid flashing content and rapidly changing numbers.
- Do not make a timeout the only way to complete an action. Give a warning and a way to extend it when a timeout is necessary.
- Skeletons, progress indicators, and transitions should support reduced motion without losing state information.

### Zoom, reflow, and touch

- The web product must remain usable at 200% browser zoom.
- Content must reflow at narrow widths without page-level horizontal scrolling, except for explicitly bounded data views.
- Primary touch targets should be at least 44×44px, with adequate separation from neighboring targets.
- Do not use hover-only disclosures for essential information or actions.
- Support pointer, keyboard, touch, and screen-reader interaction without requiring one specific input method.
- Respect mobile safe areas for fixed navigation and action bars in the native implementation.

## Financial component requirements

Every component in `@spendsense/financial-components` must document and test:

- Its accessible name and semantic role
- Keyboard behavior and callback behavior
- Focus-visible styling in both themes
- Loading, disabled, selected, and error communication
- Long labels, localized strings, and large positive or negative values
- Color-independent status meaning
- Reduced-motion behavior when it animates
- Responsive behavior at compact, tablet, and desktop widths

Examples:

- `AmountDisplay` must preserve sign, currency, precision, and a meaningful accessible label.
- `TransactionRow` must expose the merchant, date, category, account, status, and amount in a logical reading order.
- `CategoryChip` must expose its label and selected state; an icon or color cannot be the only category cue.
- `StatCard` must expose its title before its value and make trend direction understandable without color.
- `AccountBadge` must identify account type and connection status in text.
- `RecurringStatusBadge` must expose cadence, status, and next occurrence when present.

## Writing and accessibility review checklist

Before release, review each new screen or component:

- Can a new person understand the message without financial expertise?
- Does the copy describe the situation without blame or unnecessary alarm?
- Is the next action explicit and reversible where possible?
- Are amounts, dates, periods, and currencies unambiguous?
- Can every action be completed by keyboard and touch?
- Is focus always visible and logically ordered?
- Does the experience remain understandable without color, hover, motion, or sound?
- Are errors associated with the right controls and written as recovery guidance?
- Does it work in light and dark themes, at 200% zoom, and with long localized text?
- Has the Storybook accessibility check passed for every relevant state?

See `brand-principles.md` for the foundation of the SpendSense voice and `responsive-layout.md` for layout-specific accessibility behavior.
