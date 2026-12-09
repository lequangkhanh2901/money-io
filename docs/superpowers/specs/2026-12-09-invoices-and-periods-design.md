# Invoices and periods

Record daily income and expenses in manually managed periods. A period typically lasts about seven days. The first period opens at zero. Each subsequent period opens with the previous closing balance, including a negative balance.

## Approaches

- **Separate Start and Finish actions (selected).** An administrator decides when each period opens and closes. Invoice entry pauses between periods.
- **Combined rollover.** Closing and opening happen together, so invoice entry continues immediately. Each successor starts at the moment its predecessor closes.

## Data and rules

- `periods` has a UUIDv7 `id`, UTC `start_at` and nullable `end_at`, integer `start_value` and nullable `end_value`, `status` (`active` or `completed`), and UTC audit timestamps. Start and finish times are assigned by the server. The closing value is opening balance plus income minus expenses.
- `invoices` has a UUIDv7 `id`, `type` (`in` or `out`), positive integer `amount`, nullable `user_id` referencing users, required `period_id` referencing periods, `invoice_date` as YYYY-MM-DD, and UTC audit timestamps. Income requires a user. Expenses carry no user association. Reject amounts outside JavaScript's safe integer range and reject invoice mutations whose resulting period balance would exceed that range. Check closing balances before saving them.
- The invoice date defaults to today and can be set to an earlier day in the active period. Use Asia/Ho_Chi_Minh as the business timezone for today and the period's opening calendar date. Accept dates from that opening day through today, inclusive. Multiple periods can touch the same calendar day. The create request includes the expected active period ID. The API returns a conflict if that period is no longer active, so a form opened before rollover cannot silently post to the next period.
- For income creation, the API assigns the authenticated user for regular users and requires an existing user selected by a super administrator. A super administrator can edit an active invoice's type, amount, date, and income user. Period membership is fixed. Completed invoices and periods are read-only.
- Use a D1 migration with foreign keys, checks, and a partial unique index for at most one active period. Start reads the previous closing value and inserts atomically. Finish computes and saves the closing value atomically, and every invoice mutation checks active status in the same database operation as the write. Concurrent requests must preserve the single active period and the closing balance. Starting while a period is active, finishing an already completed period, creating without an active period, and changing a completed invoice return a conflict.

## API and web

- Authenticated users can list all invoices and create invoices through `GET /api/invoices` and `POST /api/invoices`. The list can filter by period and includes historical invoices across users. Use the existing list pagination pattern. `PATCH /api/invoices/:id` and `DELETE /api/invoices/:id` require `super_admin`.
- Authenticated users can list periods through `GET /api/periods`. `POST /api/periods/start` and `POST /api/periods/:id/finish` require `super_admin`. The list supplies the active period, if present, and historical periods with their opening and closing balances.
- Add an Invoices sidebar link to the signed-in app with navigation between the Invoices and Periods pages. The invoice page lists entries, offers a period filter, and supports invoice creation while a period is active. The create form defaults the date to today and uses the existing admin-only Users API for the income user picker. Show edit and delete actions to super administrators for active invoices. The periods page shows dates, status and balances, and exposes Start and Finish to super administrators when applicable.
- Follow the existing Hono modules, auth middleware, typed RPC client, and TanStack routes. Verify role checks, date validation, income user assignment, positive and negative rollover, completed-period protection, and database behavior when rollover and invoice writes overlap. Verify the web build and route access.

Scheduled rollover, currencies, and adjustments to completed periods are outside this scope.
