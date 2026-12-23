# 03 — Application Flow

## Core Client Lifecycle
1. Lead captured (`/public/lead-form` or `/leads`) → scored & deduplicated.
2. Lead converted → creates Company, Contact, and Deal atomically (idempotent).
3. Deal progresses through pipeline stages (`/deals`: Discovery → Briefing → Proposal Sent → Negotiation → Won/Lost; `Lost` requires `win_loss_reason`).
4. Brief collected (`/project-briefs` or `/public/brief/:token`).
5. Proposal prepared & versioned (`/proposals` or `/public/proposal/:token`).
6. Proposal accepted → locks accepted version and creates exactly one Project with Milestones.
7. Project milestones, deliverables, tasks & time entries managed (`/projects`, `/projects/:id`, `/tasks`).
8. Invoices issued with sequential FY GST numbering and server-side `Decimal` totals (`/finance`).
9. Payments recorded → updates invoice status to `paid`.
10. Retention & renewals tracked (`/retention`).

## Route Reconciliation (Actual `src/App.tsx` vs Target)
| Target Route | Actual Route in `src/App.tsx` | Status |
|---|---|---|
| `/login` | `/login` | Active |
| `/reset-password` | `/forgot-password` | Active (alias note) |
| `/enquire` | `/public/lead-form` | Active |
| `/brief/:token` | `/public/brief/:token` | Active |
| `/proposal/:token` | `/public/proposal/:token` | Active |
| `/invite/:token`, `/privacy`, `/terms` | — | Missing (deferred) |
| `/` | `/` (`PulseHomePage`) | Active |
| `/leads` | `/leads` | Active |
| `/companies` | `/clients` | Active |
| `/contacts` | `/contacts` | Active |
| `/deals` | `/deals` | Active |
| `/clients/:id/thread` | `/clients/:id/thread` | Active |
| `/projects` | `/projects`, `/projects/:id` | Active |
| `/tasks` | `/tasks` | Active |
| `/finance` | `/finance` | Active |
| `/settings` | `/settings` | Active |
| `/admin` | `/users` (`adminOnly`), `/audit-logs` | Active |
| `/portal/*` | `/portal` | Active |

> Legacy route aliases (`/acquisition`, `/acquisition/discovery`, `/acquisition/leads`, `/acquisition/leads/:id`, `/audit-logs`) remain preserved per Rule 2.
