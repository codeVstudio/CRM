# 12 — SEO, Analytics & Legal Copy

## SEO
- `index.html` now includes `<meta name="robots" content="noindex, nofollow" />` so private CRM, portal, and shared-link routes are never indexed.
- Only future public marketing/enquiry (`/enquire`) and legal (`/privacy`, `/terms`) pages should override robots meta tags to allow indexing.

## Analytics
- **Status:** Not yet integrated (no third-party tracker currently sends data).
- When enabling a privacy-friendly analytics provider:
  - Gate non-essential tracking behind explicit consent.
  - Never transmit personal names, emails, phone numbers, invoice amounts, or share tokens.
  - Allowed event names: `lead_form_viewed`, `lead_form_submitted`, `login_succeeded`, `login_failed`, `lead_converted`, `deal_stage_changed`, `proposal_sent`, `proposal_accepted`, `invoice_issued`, `payment_recorded`, `api_error`.

## Legal Pages (Draft Placeholders — Requires Legal Review)
Public `/privacy` and `/terms` pages are not yet added to the SPA. Do **not** publish unapproved copy as final. Resolve these placeholders before publishing:
- `[LEGAL_ENTITY_NAME]`
- `[REGISTERED_ADDRESS]`
- `[PRIVACY_EMAIL]`
- `[GRIEVANCE_OFFICER_NAME_AND_CONTACT]`
- `[DATA_RETENTION_PERIOD]`
- `[DATABASE_PROCESSING_REGION]`
- `[CONTRACTUAL_PAYMENT_AND_LIABILITY_TERMS]`

## Indian DPDP & GST Notes
- Confirm DPDP Act compliance and data-processing region with legal counsel before production launch.
- Invoice numbering (`backend/app/modules/finance_v2/router.py`) uses unique FY-scoped sequential IDs `<= 16` characters (`INV-26-0001`). Confirm SAC code and CGST/SGST vs IGST split rules with an accountant.
