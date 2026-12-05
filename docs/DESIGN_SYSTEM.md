# Design System

**Product:** Career Tracker  
**Direction:** Modern productivity dashboard — clean typography, neutral surfaces, muted purple accents, light & dark themes, accessible components.

---

## 1. Brand & visual principles

1. **Clarity over decoration** — prioritize scanability of lists, boards, and dates.
2. **Neutral canvas, purposeful accent** — muted purple for primary actions and focus; neutrals for structure.
3. **One shell composition** — persistent sidebar + content; first paint reads as a focused workspace, not a marketing collage.
4. **Consistent density** — comfortable padding; avoid card-on-card nesting unless the card wraps a discrete interaction (form, dialog, kanban card).
5. **Motion with meaning** — short transitions for navigation, theme, and board moves; respect reduced motion.

---

## 2. Typography

Avoid default system-only stacks as the sole brand voice. Prefer a distinctive but readable pairing loaded via Google Fonts or self-hosted files:

| Role | Recommendation | Weight | Notes |
|------|-----------------|--------|-------|
| **Display / brand** | `"Source Serif 4"` or `"Fraunces"` | 600–700 | Sidebar wordmark / empty-state titles |
| **UI / body** | `"Source Sans 3"` or `"DM Sans"` | 400–600 | Forms, tables, nav |
| **Mono (optional)** | `"IBM Plex Mono"` | 400 | IDs, JSON snippets in Settings |

**Scale (rem, root 16px):**

| Token | Size | Line height | Use |
|-------|------|-------------|-----|
| `--font-size-xs` | 0.75rem | 1.25 | Meta, badges |
| `--font-size-sm` | 0.875rem | 1.4 | Secondary, table cells |
| `--font-size-md` | 1rem | 1.5 | Body |
| `--font-size-lg` | 1.125rem | 1.45 | Section titles |
| `--font-size-xl` | 1.5rem | 1.3 | Page titles |
| `--font-size-2xl` | 2rem | 1.2 | Empty-state / brand |

---

## 3. Color tokens

Muted purple accents on neutral backgrounds. Avoid neon purple glows and heavy multi-layer shadows.

### 3.1 Light theme

| Token | Value | Role |
|-------|-------|------|
| `--color-bg` | `#F6F5F8` | Page background |
| `--color-bg-elevated` | `#FFFFFF` | Panels, sidebar |
| `--color-bg-muted` | `#ECEAF1` | Stripes, chips soft |
| `--color-border` | `#D9D5E3` | Dividers |
| `--color-text` | `#1C1924` | Primary text |
| `--color-text-muted` | `#5C5668` | Secondary |
| `--color-text-inverse` | `#F8F7FB` | On primary |
| `--color-primary` | `#6B5B95` | Primary actions |
| `--color-primary-hover` | `#5A4B82` | Hover |
| `--color-primary-muted` | `#E8E3F2` | Selected row / soft fill |
| `--color-focus` | `#7C6BAD` | Focus ring |
| `--color-success` | `#2F6F4E` | Offer / success |
| `--color-warning` | `#8A6D1D` | Deadline soon |
| `--color-danger` | `#9B3B3B` | Rejected / destructive |
| `--color-info` | `#3D5A80` | Informational |

### 3.2 Dark theme

| Token | Value | Role |
|-------|-------|------|
| `--color-bg` | `#14121A` | Page background |
| `--color-bg-elevated` | `#1E1B26` | Panels, sidebar |
| `--color-bg-muted` | `#2A2633` | Soft surfaces |
| `--color-border` | `#3A3545` | Dividers |
| `--color-text` | `#F2F0F7` | Primary text |
| `--color-text-muted` | `#A8A1B8` | Secondary |
| `--color-text-inverse` | `#1C1924` | On primary |
| `--color-primary` | `#A89AD4` | Primary actions |
| `--color-primary-hover` | `#B8ACDF` | Hover |
| `--color-primary-muted` | `#2F2940` | Soft fill |
| `--color-focus` | `#C4B8E8` | Focus ring |
| `--color-success` | `#6FBF8F` | Success |
| `--color-warning` | `#D4B45A` | Warning |
| `--color-danger` | `#E07A7A` | Danger |
| `--color-info` | `#7A9CC0` | Info |

### 3.3 Status colors

Map each application status to a readable badge (bg + text) with AA contrast in both themes. Example light mapping:

| Status | Accent idea |
|--------|-------------|
| Wishlist | Neutral slate |
| Applied | Info blue |
| In Review | Muted purple |
| Interview | Warning amber |
| Offer | Success green |
| Rejected | Danger red |
| Withdrawn | Muted gray-violet |

---

## 4. Spacing, radius, elevation

| Token | Value |
|-------|-------|
| `--space-1` … `--space-8` | 4, 8, 12, 16, 24, 32, 48, 64 px |
| `--radius-sm` | 6px |
| `--radius-md` | 10px |
| `--radius-lg` | 16px |
| `--shadow-sm` | `0 1px 2px rgba(28, 25, 36, 0.06)` |
| `--shadow-md` | `0 4px 16px rgba(28, 25, 36, 0.08)` |

Prefer borders + subtle shadow over heavy glassmorphism. Kanban cards may use `--shadow-sm` for affordance.

---

## 5. Layout

### 5.1 Shell

- **Sidebar** (~256px desktop): brand, primary nav (Lucide icons + labels), theme control, collapse on tablet.
- **Main**: page header (title + actions) + content region.
- **Mobile**: off-canvas sidebar; top bar with menu button; touch targets ≥ 44px.

### 5.2 Breakpoints

| Name | Width |
|------|-------|
| `sm` | ≥ 640px |
| `md` | ≥ 768px |
| `lg` | ≥ 1024px |
| `xl` | ≥ 1280px |

### 5.3 Grid

- Dashboard: CSS grid, 1 col mobile → 2–3 cols desktop; avoid stuffing stats, schedules, and promos into a single cramped hero—each widget has one job.
- Tables: horizontal scroll wrapper on small screens rather than crushing columns.

---

## 6. Components

Document and implement consistently:

| Component | Notes |
|-----------|-------|
| **Button** | Primary, secondary, ghost, danger; loading & disabled states |
| **Icon button** | Accessible name required |
| **Text field / Textarea / Select** | Labels, hints, errors; `aria-invalid` |
| **Checkbox / Radio / Switch** | Theme & filter controls |
| **Badge** | Status and priority |
| **Table** | Sortable headers; row actions |
| **Modal / Drawer** | Focus trap; Esc closes; labelled |
| **Empty state** | Illustration or Lucide icon, short copy, one CTA |
| **Toast** | `aria-live="polite"`; auto-dismiss with pause on focus |
| **Tabs** | Analytics / settings subsections |
| **Kanban column & card** | Keyboard move menu in addition to drag |
| **Calendar cell** | Event dots/list; selected day panel |
| **Sidebar nav item** | Active state with `--color-primary-muted` |

Cards are appropriate for Kanban items, dashboard widgets, and dialogs—not as decorative wrappers around every section.

---

## 7. Iconography

- Library: **Lucide Icons**
- Default size: 20px in nav; 16px inline; 24–32px empty states
- Stroke width consistent (typically 1.75–2)
- Decorative icons: `aria-hidden="true"`; interactive icons need text alternative

---

## 8. Motion

| Interaction | Duration | Easing |
|-------------|----------|--------|
| Color / theme | 200ms | ease |
| Sidebar / drawer | 250ms | ease-out |
| Modal enter | 180ms | ease-out |
| Kanban snap | 150ms | ease |
| Toast | 200ms | ease |

`@media (prefers-reduced-motion: reduce)` → disable non-essential transitions.

Ship at least: (1) theme cross-fade, (2) view/outlet fade or slide, (3) kanban card lift/move feedback.

---

## 9. Accessibility checklist

- Contrast ≥ 4.5:1 for text; ≥ 3:1 for large text and UI boundaries
- Visible focus ring using `--color-focus`
- Do not rely on color alone for status (include label/icon)
- Form errors linked via `aria-describedby`
- Skip link to main content
- Charts: provide tabular/text summary alternative near Chart.js canvases

---

## 10. Content tone

- Concise, professional, encouraging—not playful slang
- Empty states explain *what* and *what to do next*
- Destructive copy is explicit (“Delete 3 applications permanently”)
- English (US/UK consistency: prefer **Organize**, **Analyze** spelling in UI if American English is chosen—pick one in Phase 2 and stick to it)

---

## 11. Theme persistence

- Store preference in `Meta.theme`
- Apply `data-theme="light|dark"` on `document.documentElement`
- `system` listens to `prefers-color-scheme` changes

---

## 12. CSS organization

Follow [ARCHITECTURE.md](ARCHITECTURE.md): `tokens.css` → `base.css` → `layout.css` → `components.css` → `utilities.css`. Views may add thin view-specific sheets only when necessary.
