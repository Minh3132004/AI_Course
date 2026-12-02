---
name: taste-design
description: TasteSkill (tasteskill.dev) editorial frontend design system and pre-flight quality gate for ClubHub. Apply whenever editing UI components, layouts, typography, or styles in client/.
---

# ClubHub TasteSkill Design System

Calibrated to **tasteskill.dev** (`DESIGN_VARIANCE: 7` · `MOTION_INTENSITY: 5` · `VISUAL_DENSITY: 4`).

## 1. Typography
- Display headings: `Plus Jakarta Sans` (`-0.03em` letter-spacing, weight `700`/`800`).
- Body copy: `DM Sans` (`400`/`500`/`600`).
- Codes, dates, seat counters, QR tokens: `JetBrains Mono`.
- Never fall back to generic Inter/Roboto SaaS defaults.
- **Zero em dashes (`—`)** in UI copy. Max 1 middle dot (`·`) per line. No AI filler hype words ("seamless", "unleash", "elevate").

## 2. Color & Theme Calibration
- Use **only** CSS custom properties from `client/src/styles/tokens.css` (zero hardcoded hex values in `styles.css`).
- Light theme: warm editorial alabaster canvas (`#f7f5f0`), paper surfaces (`#ffffff`), hairline stone borders (`#e4dfd5`), deep ink text (`#161513`, muted `#5c574f` >= 4.5:1 WCAG AA).
- Single primary accent: Editorial Terracotta (`#c9410b`). Zero unprompted purple/blue SaaS gradients.
- Full Dark Mode via `[data-theme="dark"]` persisted to `localStorage` (`clubhub.theme`).

## 3. Layout & Imagery
- Avoid cookie-cutter identical card loops. Open with an asymmetric split hero (editorial copy + live campus photo showcase) and a featured 2-column magazine event card above the visual grid.
- Every event card, club card, detail modal, and ticket card displays purposeful editorial photography (`/images/*.jpg` or validated `https://` cover URLs) with descriptive `alt` text.

## 4. Motion & Accessibility
- Animate only compositor properties (`transform`, `opacity`).
- Respect `@media (prefers-reduced-motion: reduce)`.
- Preserve keyboard navigation, `:focus-visible` rings, semantic landmarks, and zero horizontal overflow at `375px`.

