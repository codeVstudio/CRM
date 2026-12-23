# 04 — UI/UX Design & Design System

**Strict Preservation Note:** Per explicit user requirement (`DONT CHNAGE THE CURRENT UI AND UX`), no existing visual layout, theme tokens, or component styling was altered during this audit/hardening pass.

## Existing Design System (`src/styles/tokens.css`)
- Frosted-glass surface tokens (`--cv-glass`, `--cv-glass-strong`, `--cv-surface`, `--cv-border`, `--cv-text-primary`, `--cv-text-secondary`, `--cv-text-muted`).
- Light & dark modes toggled via `useThemeStore` (`.dark` class on root).
- Wallpaper with configurable dim overlay (`--wallpaper-dim`, default `0.82` light / `0.86` dark).
- Typography: **Newsreader** (editorial/display headings & numbers) + **Inter** (UI body) + **JetBrains Mono** (codes/keys) loaded via Google Fonts in `index.html`.
- Brand logo: user-provided `public/logo.jpg` rendered via `src/components/brand/Logo.tsx` and favicon in `index.html`.
- Sidebar (`src/components/layout/Sidebar.tsx`): resizable (`200–400px`), collapsible (`72px`), ChatGPT-style top bar with Search (`Ctrl+K`) + toggle, themed `fixed` hover tooltips.
- Keyboard shortcuts (`src/components/layout/AppShell.tsx`): `Ctrl/Cmd+K` Command Palette, `?` Shortcuts Modal, `G` chord navigation (`G H/L/C/D/T/P/F`).

## Token Reconciliation vs Target Prompt Table
| Token | Current (`tokens.css` Light / Dark) | Prompt Target (Light / Dark) | Note |
|---|---|---|---|
| Background | `#f4f7fc` / `#050b18` | `#F7F9FC` / `#0A1020` | Preserved existing palette |
| Brand Navy | `#002868` | `#002868` / `#9DBBFF` | Preserved |
| Primary Blue | `#0066ff` / `#1a75ff` | `#0057E0` / `#5C9BFF` | Preserved |
| Highlight Cyan | `#00aaff` | `#00AAFF` / `#33BBFF` | Aligned |
| Success / Warning / Danger | `#059669` / `#d97706` / `#dc2626` | `#18794E` / `#915B00` / `#C62F3B` | Preserved |

## Shared Component Inventory
- `src/components/ui/` — Accordion, Avatar, Badge, Button, Card, Checkbox, Chip, CommandPalette, CompanySelector, DataTable, DatePicker, DealHealthRing, Drawer, Dropdown, EmptyState, GlassPanel, IconButton, Input, KanbanBoard, MetricCard, Modal, MultiSelect, Popover, Progress, Select, ShortcutsModal, Skeleton, StatCard, Stepper, Switch, Tabs, Textarea, Timeline, Toast, Tooltip.
- Recent UI fixes preserved: dark-mode `Modal`, `Messages`, `CompanySelector`, collapsed `Sidebar` popover width & outside-click dismissal, logo aspect/shrink, themed tooltips, resizable sidebar.
