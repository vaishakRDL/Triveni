# Triveni Production Planning & Machine Scheduling

A production-planning and machine-scheduling application: React + MUI frontend, Express (Service/Controller/Repository) backend, MariaDB.

## Stack

- **Frontend**: React 18, Vite, MUI 5, React Router 6, Axios, TanStack Query
- **Backend**: Node.js, Express, JWT auth, RBAC, ExcelJS, mysql2 (connection pool, transactions)
- **Database**: MariaDB, raw SQL migrations (no ORM), FKs + indexes + unique constraints

## Repository layout

```
backend/
  src/
    config/        env, MariaDB pool, app-wide constants (roles, statuses, transitions)
    db/             SQL migrations, migration runner, seed script
    middleware/     auth (JWT), rbac, validation (zod), file upload, error handler, logging
    validators/     zod schemas (API bodies) + Excel row validators
    repositories/   all SQL queries, one file per table/entity
    services/       business logic (Excel import pipeline, auto-plan, validation, etc.)
    controllers/     thin HTTP handlers only
    routes/v1/       versioned REST routes
  uploads/, logs/
frontend/
  src/
    api/            axios service calls per module
    hooks/           TanStack Query hooks per module
    components/common, components/planning   reusable UI (DataTable, FilterBar, ExcelUpload, GanttBoard, ...)
    pages/          one folder per module (productionPlan, machine, shift, allocation, planning, dashboard, auth)
    layouts/, routes/, contexts/ (AuthContext), constants/
```

## First-time setup

1. **Database** — point the app at an existing MariaDB server (10.4+):
   ```
   cd backend
   cp .env.example .env      # edit DB_HOST/DB_USER/DB_PASSWORD/DB_NAME, JWT secrets
   ```
   Create the database and an app user (adjust host/password):
   ```sql
   CREATE DATABASE tiveni_production_planning CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'tiveni_app'@'%' IDENTIFIED BY 'change_me';
   GRANT ALL PRIVILEGES ON tiveni_production_planning.* TO 'tiveni_app'@'%';
   ```
2. **Install deps** (npm workspaces, run once from repo root):
   ```
   npm install
   ```
3. **Migrate + seed**:
   ```
   npm run migrate   # applies backend/src/db/migrations/*.sql in order, tracked in schema_migrations
   npm run seed      # roles/permissions, an Admin user, Shifts A/B/C, a default machine group
   ```
   Seeded login: `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `backend/.env` (default `admin@tiveni.local` / `Admin@12345` — **change this password after first login**).
4. **Run**:
   ```
   npm run dev:backend    # http://localhost:5050 (PORT in backend/.env)
   npm run dev:frontend   # http://localhost:5173, proxies /api to the backend
   ```

This was built and verified against a real local MariaDB 10.4 instance: migrations apply cleanly, and the full workflow (Excel upload → validation → Order Plan Number generation → production orders → machine/shift allocation → auto-plan → planning validation → confirm → production schedule → dashboard) was exercised end-to-end via the API.

## Notes, defaults and deliberate simplifications

- **Excel columns are configurable**, not hard-coded: see the `excel_column_mappings` table (migration `008_excel_config.sql`). Add/rename/reorder columns there without touching code; `is_required` controls mandatory-field validation.
- **Order Plan Number** (`OP-YYYYMMDD-NNNN`) is generated inside a DB transaction using `SELECT ... FOR UPDATE` on a per-date counter row (`order_plan_sequences`), so concurrent uploads on the same day never collide.
- **Machine-item compatibility** is only enforced when at least one mapping row exists for an item; an item with no configured mappings is treated as unrestricted. Configure mappings via `POST /machines/:id/items`.
- **Auto-Plan** is a greedy allocator: orders are pre-sorted by required date → priority → order rank, then walked forward day-by-day/shift-by-shift across compatible, available, non-maintenance/breakdown machines, packing each shift's remaining capacity before moving on. It reuses the exact same `planValidation.service.js` rules a manual edit would go through, so nothing it produces can violate the business rules in section 12 of the spec.
- **Scheduling model**: `machine_plans` holds the mutable Auto/Manual draft; `production_schedule` is the immutable row created on Confirm. Multiple orders packed into the same machine/shift/date get sequential, non-overlapping sub-windows (not the full shift span) — this is what makes the overlap-conflict check meaningful instead of flagging every co-scheduled order as a false conflict.
- **Confirming a Partially Planned plan is allowed** — real planners often deliberately confirm the portion that could be scheduled and handle the remainder separately; see `PRODUCTION_PLAN_STATUS_TRANSITIONS` in `backend/src/config/constants.js` if you want to forbid this.
- **Gantt board** (`GanttBoard.jsx`) is click-to-select, not drag-and-drop yet — the block geometry (absolute position from `start_time`/`end_time`) is already there for wiring up HTML5 drag-and-drop or a library like `dnd-kit` on top.
- Large-file Excel import buffers parsed rows in memory (fine to tens of thousands of rows) rather than streaming inserts row-by-row; DB writes are batched (500 rows/insert) inside a single transaction. For truly massive files (500k+ rows) you'd want a queue/worker instead of a synchronous request.
- Only the modules explicitly asked for got full screens; simpler reference data (Items, Customers, Operators, Roles, Users, Audit Log) got working list/create APIs and are wired into the frontend API layer, but only get a full dedicated page where the spec called for one (Machines, Shifts, Allocation, Planning). Wire up simple pages for the rest the same way (`DataTable` + `FilterBar` + a create dialog) if you want dedicated screens for them too.

## Test data created during verification

While verifying this build against your local MariaDB (root, no password, `127.0.0.1:3306`), a `tiveni_production_planning` database and a `tiveni_app` user were created, and these test records were inserted: item `ITEM001`, customer `CUST001`, machine `M001`, two machine-shift allocations, and two production plans (`OP-20260820-0001`, `OP-20260820-0002`, the latter confirmed through to a production schedule). Let me know if you'd like these dropped/reset before you start using it for real — easiest is `DROP DATABASE tiveni_production_planning;` then re-run `npm run migrate && npm run seed`.
