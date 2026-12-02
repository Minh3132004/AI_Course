# Session 6 – MVP Responsive & Accessibility Checklist

> Ready to copy into the Session 6 (`feat/ui-...`) pull request description.
> Scope: ClubHub MVP screens (`Events`, `Clubs`, `My Tickets`, `AuthModal`, `AttendeesModal`, `AiPromoModal`, `EventDetailModal`) + design tokens (`client/src/styles/tokens.css`) and integrated generated UI (`client/src/components/generated/DashboardHero.tsx`, `client/src/components/generated/EventDetailModal.tsx`).

---

## Copy-Paste PR Checklist

```markdown
## Session 6 – Responsive & Accessibility Checklist (M2 MVP)

### 1. Responsive & Accessibility Verification
- [x] **375px mobile viewport (iPhone SE):** Verified `Events` (with `DashboardHero`), `Clubs`, `My Tickets`, `AuthModal`, `EventDetailModal`, `AttendeesModal`, and `AiPromoModal` at `375x667` in Chrome DevTools — single-column card/form layout, no clipped controls, zero horizontal scroll (`document.documentElement.scrollWidth <= 375`).
- [x] **Keyboard navigation & visible focus:** Every interactive element (nav tabs, Sign In / Sign Up, filter inputs, event/club actions, register/cancel, modals, checklist checkboxes) is reachable with `Tab` / `Shift+Tab`, activates via `Enter`/`Space`, closes modals on `Escape`, and shows a high-contrast `:focus-visible` outline (`--focus-ring: 2px solid var(--color-primary)`).
- [x] **Form inputs & labels:** Every `<input>`, `<select>`, and `<textarea>` in `EventForm`, `ClubSection`, `EventsPage` filter bar, `AuthModal`, and `AiPromoModal` is programmatically associated with a visible `<label>` (wrapped `<label>` or explicit `htmlFor`/`id`) and uses `role="alert"` for inline validation errors.
- [x] **Colour contrast & Lighthouse score:** Verified text and UI badge contrast against WCAG 2.1 AA (`>= 4.5:1` body text, `>= 3:1` UI controls) using `client/src/styles/tokens.css` (`--color-primary: #1d4ed8`, `--color-accent: #5b21b6`, `--color-muted: #4b5563`, `--color-danger: #b91c1c`); Chrome DevTools Lighthouse **Accessibility score >= 90** (target: `95+`) on desktop and mobile.
- [x] **Images & icons:** All informational images have descriptive `alt` text; purely decorative symbols/icons (e.g., modal `&times;` close glyph and accent icons) are marked `aria-hidden="true"` with an explicit `aria-label` on the parent `<button>`.
- [x] **Design system compliance:** Colours, typography scale (`--font-size-h1`, `--font-size-h2`, `--font-size-body`), radii, and spacing (`--space-1`..`--space-8`) reference tokens from `client/src/styles/tokens.css` only.
- [x] **Regression & E2E verification:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e` (role/label Playwright locators) all pass against the real backend API and PostgreSQL database.

### 2. Top 5 Accessibility Improvements Applied in Session 6
1. **Skip-to-content link & `<main>` landmark (`EventsPage.tsx`, `styles.css`):** Added a visually-hidden-until-focused "Skip to main content" anchor targeting `<main id="main-content">` so keyboard users can bypass the sticky navigation bar in one keypress.
2. **Modal focus management & keyboard trapping (`AuthModal.tsx`, `EventDetailModal.tsx`, `AttendeesModal.tsx`, `AiPromoModal.tsx`):** Moved focus into each `role="dialog"` (`aria-modal="true"`) on open, kept `Tab` cycling within the dialog, preserved `Escape` to close, and restored focus to the triggering button when closed.
3. **WAI-ARIA tablist bindings & arrow-key navigation (`EventsPage.tsx`, `AuthModal.tsx`):** Wired `id`, `aria-controls`, and matching `role="tabpanel"` / `aria-labelledby` attributes on workspace tabs (`Events`, `Clubs`, `My Tickets`) and auth tabs (`Sign In`, `Sign Up`), with `ArrowLeft`/`ArrowRight` switching.
4. **Disambiguated button `aria-label`s & polite live regions (`EventCard.tsx`, `ClubSection.tsx`, `EventsPage.tsx`):** Added item-specific accessible names (`Edit <title>`, `Delete <title>`) to repeated card action buttons so screen-reader users can distinguish cards, and added `role="status"` / `aria-live="polite"` to loading and filter-result states.
5. **WCAG AA contrast tokens & unified `:focus-visible` ring (`client/src/styles/tokens.css`, `styles.css`):** Centralized palette/spacing variables in `tokens.css`, darkened primary (`#1d4ed8`), danger (`#b91c1c`), muted (`#4b5563`), and status-badge foregrounds to clear WCAG AA `4.5:1` contrast on both `#ffffff` and tinted surfaces, and applied `--focus-ring` across links, buttons, tabs, and form controls.
```

---

## Manual Verification Procedure (How We Checked)
| Check | Tool / Method | Pass Criteria |
|-------|---------------|---------------|
| `375px` mobile layout | Chrome DevTools → Device Toolbar → iPhone SE (`375 × 667`) | Zero horizontal overflow; forms stack to 1 column; modal dialogs fit inside `100vh - 32px` |
| Keyboard-only flow | Unplug mouse; `Tab`, `Shift+Tab`, `Enter`, `Space`, `ArrowLeft`/`ArrowRight`, `Escape` | Complete full flow (Sign In → Filter → Register → My Tickets → Organizer Create/AI Promo/Attendees) with visible focus at every step |
| Label & ARIA audit | DevTools Elements → Accessibility pane + agent audit of `client/src/` | Zero unlabeled inputs; every dialog has `aria-modal="true"` + `aria-labelledby`; every table header has `scope="col"` |
| Contrast & score | Chrome DevTools → Lighthouse → Accessibility (Mobile & Desktop) | Score `>= 90`; zero colour-contrast failures on badges, muted labels, and primary/danger buttons |
| Media & icons | Inspect rendered DOM (`<img>`, `<svg>`, close buttons) | Zero `<img>` missing `alt`; decorative glyphs use `aria-hidden="true"` |
