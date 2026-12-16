# Potential Clients — local review

The existing Career Steps admin portal now has **Potential Clients** immediately above **Clients & Projects**. It uses the same Worker, admin session, CSRF protection, D1 database, clients, and projects. It has no connection to Hope Sojourns or Christian Steps records. The Grant Tracker guide was used only as a workflow reference for proposal dates, contacts, document links, and keeping estimated amounts outside the ledger.

From `worker/`, run `npm run dev -- --port 8787`, then open:

<http://localhost:8787/admin/#/opportunities>

This is the existing localhost-only, in-memory demo. Changes survive navigation within that tab, but reload resets all sample data. The Thornburg Foundation AI, Data & Operations proposal is seeded **only in this demo**, at $72,000 with a December 16, 2026 submitted date and Proposal Sent stage. Its follow-up date is illustrative. It is not a client or revenue. Migration 0008 contains no sample records.

## Review workflow

1. Add an opportunity with company, contact, title, stage, value, proposal dates, next follow-up, notes, and optional HTTP(S) supporting documents URL.
2. Search by company, title, contact details, stage, or notes. Combine stage and follow-up filters. Overdue, today, and the next seven days have visible badges; converted and Lost opportunities are closed for follow-ups.
3. Save a sample as Signed and choose **Convert to Client**. Review billing name, company, email, phone, and notes/address. Choose an existing client or create one; optionally create a project.
4. Existing clients retain their details and are reactivated if inactive. To edit them, use the linked client after conversion. When creating, a company matching an existing company or client name (ignoring capitalization and outer spaces) reuses that client. Alternate spellings can be linked explicitly with the client selector.
5. Conversion retains the opportunity and adds links to the client and optional project. The client list links back to its opportunities. The converted Signed stage and conversion links cannot be overwritten or deleted through record endpoints.
6. Open an invoice and an expense form and select the client. Cancel each form. Conversion never creates or sends an invoice, posts income, records expenses, or calls an email provider.

## Validation

- Browser review: create a prospect, save Signed, convert with a project, inspect links, select the client in the existing invoice and expense forms, and exercise search, stage, and overdue filters.
- `npm test`: includes an isolated Miniflare D1/R2 integration test using real migrations and authenticated API routes. It tests unauthenticated access, CSRF/origin failures, server validation, non-Signed conversion rejection, concurrent/repeated conversions, same-company reuse, explicit existing-client linking, inactive-client reactivation, history protection, audit uniqueness, no financial side effects, and rollback/retry after a project failure.
- `npm run check`: synchronizes local assets, type-checks the frontend integration and Worker tests, and builds a deployment dry run. It does not deploy.
- JavaScript syntax and `git diff --check` checks.

No production records, remote migrations, commits, pushes, or deployments are part of this review. After approval, release requires applying **0008_potential_clients.sql** to the existing Career Steps production D1 database before deploying the Worker and publishing the canonical admin assets to the existing website. Do not seed the preview examples remotely.
