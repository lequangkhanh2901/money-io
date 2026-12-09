# Invoices and Periods Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record daily income and expenses and carry signed balances through manually managed periods.

**Architecture:** D1 owns period and invoice invariants. Hono exposes authenticated routes and typed responses consumed by TanStack Router pages through the shared session-aware client.

**Tech Stack:** Bun, Hono, Cloudflare D1, React, TanStack Router, StyleX.

**Spec:** [Invoices and periods](../specs/2026-12-09-invoices-and-periods-design.md)

## Global Constraints

- Use UUIDv7, positive whole-number invoice amounts and signed safe-integer balances. Use UTC for audit timestamps and Asia/Ho_Chi_Minh for calendar dates.
- Start and Finish are separate super-admin operations. At most one period is active. Completed periods and invoices are read-only.
- Reuse auth middleware, D1 bindings, typed RPC and the existing router. Keep Worker code compatible with standard Web APIs.

## Review Focus

- A stale invoice form must return a conflict even if the successor starts on the same calendar day.
- A delete that removes an offsetting amount must roll back if the resulting balance is unsafe.
- A client-supplied user ID must not override the signed-in user on regular-user income.
- An impossible calendar date or a date before the opening day must be rejected.
- A same-day successor and a delayed or repeated Finish request must preserve the successor.

### Task 1 — Database and period API

**Files:** Create `apps/api/migrations/0002_create_invoices_and_periods.sql`, `apps/api/src/modules/period/infrastructure/periods.ts`, `apps/api/src/modules/period/presentation/routes.ts`, and `apps/api/tests/modules/period/presentation/routes.test.ts`. Modify `apps/api/src/index.ts`. Create `apps/api/tests/support/ledger-db.ts` to apply both SQL migrations to an in-memory Bun SQLite database through a test-only D1 adapter.

**Interfaces:** Export `periodRoutes` as a typed Hono router. Return `{ periods: Period[], activePeriod: Period | null }` from GET. Start and Finish return `{ period: Period }` with 201 and 200 respectively. The `Period` type follows the spec's database fields, with nullable `end_at` and `end_value` until closure.

- [ ] Add route and database tests for signed opening and closing values, zero first opening, 403 for regular-user start/finish, a 409 for double Start, and a 409 for a delayed Finish against an already closed period. Assert the successor remains active and unchanged. Test overlapping operations against real SQLite statements and assert one active row and a close that includes all accepted writes.
- [ ] Run `bun test apps/api/tests/modules/period` and confirm the new tests fail on missing routes or persistence behavior.
- [ ] Create the two STRICT tables, foreign keys and checks from the spec, with a partial unique index on active status and an invoice index on period. Guard invoice writes at the database boundary against completed periods and unsafe resulting balances. Use integer arithmetic and fail closed on overflow.
- [ ] Implement `listPeriods(db): Promise<{ periods: Period[]; activePeriod: Period | null }>`, `startPeriod(db, id: string): Promise<Period | null>`, and `finishPeriod(db, id: string): Promise<Period | null>` using the existing database binding type. Start and Finish each use one conditional SQL write with RETURNING. Sort periods newest first by opening timestamp and UUID. Distinguish unknown finish IDs (404) from completed periods (409). Mount under `/api/periods`.
- [ ] Rerun the targeted tests and verify the real migration and period routes pass.

### Task 2 — Invoice API

**Files:** Create `apps/api/src/modules/invoice/application/invoice-date.ts`, `apps/api/src/modules/invoice/infrastructure/invoices.ts`, `apps/api/src/modules/invoice/presentation/routes.ts`, `apps/api/src/modules/invoice/presentation/validators.ts`, and `apps/api/tests/modules/invoice/presentation/routes.test.ts`. Modify `apps/api/src/index.ts`.

**Interfaces:** Export `invoiceRoutes` and `invoiceDate(time: Date): string` for Vietnam calendar-date formatting in the API. JSON create fields are `period_id`, `type`, `amount`, optional `invoice_date`, and optional `user_id`. PATCH accepts the four mutable fields and validates the merged invoice, including type transitions. The invoice JSON follows the spec's fields. GET accepts `period_id`, `page`, and `limit`, and returns `{ invoices, total }`. POST and PATCH return `{ invoice }` with 201 and 200. DELETE returns 204.

- [ ] Test regular-user income with a supplied foreign user ID and assert the stored ID is the actor's. Test admin income with missing, valid, and unknown users. Test unrestricted listing with period filtering, pagination and historical rows. Test 400 for invalid dates and amounts, 403 for regular-user mutations, 409 for closed or stale period writes, and 404 for absent invoice IDs. Assert failed writes leave data unchanged. Include a fixed timestamp around Vietnam midnight and a delete that would yield an unsafe balance.
- [ ] Run `bun test apps/api/tests/modules/invoice` and confirm the new tests fail on missing routes or persistence behavior.
- [ ] Implement exact calendar validation for `YYYY-MM-DD`, including leap days and the inclusive opening-day through today range. Derive the opening day from the target period's persisted timestamp. Use the existing JSON validation conventions and existing user lookup. Clear the user ID on expense writes. Bind the expected period to the conditional INSERT, and check active status in the UPDATE and DELETE statements. For PATCH, apply only provided fields against the current row and guard any pre-read validation against concurrent row changes.
- [ ] Mount under `/api/invoices`. Sort list rows by invoice date descending, creation timestamp descending, then ID descending, with pagination matching Users.
- [ ] Run `bun test apps/api/tests/modules/invoice apps/api/tests/modules/period` and confirm authorization, assignment, concurrency and rollover assertions pass.

### Task 3 — Signed-in pages

**Files:** Create `apps/web/src/features/invoices/invoices-page.tsx`, `apps/web/src/features/invoices/invoice-form.tsx`, `apps/web/src/features/periods/periods-page.tsx`, `apps/web/src/routes/_app/invoices.tsx`, and `apps/web/src/routes/_app/periods.tsx`. Modify `apps/web/src/layouts/app-layout.tsx`, `apps/web/src/router.test.ts`, and the generated `apps/web/src/routeTree.gen.ts` via the router generator.

**Interfaces:** Export `InvoicesPage()` and `PeriodsPage()`. Consume the typed RPC contracts above, authenticated route context for the current role, and the existing admin-only users list for search and selection.

- [ ] Add router tests for signed-out redirects from both routes and signed-in route access with mocked API responses. Verify regular users have no admin controls and a stale create shows the conflict and refreshes the period state without retrying against the new period.
- [ ] Run `bun test apps/web/src/router.test.ts` and confirm new routes or behavior are missing.
- [ ] Implement linked Invoices and Periods views with the Invoices sidebar entry. Show the active period and historical entries, use pagination and the period filter, and refresh data after writes. Default the date using the business timezone. Show the paginated user picker for administrator income only. Provide pending and error feedback for writes. Expose period actions and active invoice editing and deletion according to role.
- [ ] Run `bun run build` to generate routes and build the frontend, then `bun test`. Verify both pass. Exercise the migration and invoice-to-rollover workflow on local D1 where Wrangler is available, with no remote deployment.

When Git metadata is available, use one scoped commit per passing task. This checkout exposed no usable Git metadata during planning.
