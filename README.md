# RenewDesk frontend

React, TypeScript, TanStack Start, TanStack Query and Tailwind. Application data is accessed exclusively through the separate NestJS API at `C:/Users/kiran/Code/insurancezone/backend`. This checkout has no nested backend project or application-data server functions. TanStack Start still renders pages on the server; its server entry is presentation infrastructure.

## Architecture and folders

```text
insurancezone/                        # This frontend checkout
  src/routes/                         # Pages; signed-in pages under _authenticated
  src/features/<feature>/api.ts       # Query options and optimistic mutations
  src/lib/nestjs-api.ts               # Authenticated HTTP transport
  src/lib/workspace-types.ts          # UI domain types
  src/lib/urgency.ts                  # Renewal urgency and queue rules
  src/lib/format.ts                   # Indian date, money and phone formatting
  src/integrations/supabase/          # Supabase authentication integration
  src/test/                          # UI, transport, validation and cache tests

C:/Users/kiran/Code/insurancezone/backend/
  src/auth/                          # Verified Supabase JWT guard
  src/customers/                     # Customer CRUD
  src/policies/                      # Policy CRUD
  src/workspace/                     # Call logs, renewals, report import and queue reads
  src/database/                      # Entities, connection config and versioned migrations
```

Lovable-managed `drizzle/`, `supabase/migrations/` and generated integration files are retained as required by the project rules. The frontend does not use those migrations or generated server authentication helpers for application data. Do not run legacy migrations as part of the new API deployment.

## Local setup

Use Node 22.22.3+ (22.x), or Node 24.15.0+ (24.x), and npm. Run the API and frontend in separate terminals.

```powershell
# Terminal 1: separate backend
Set-Location C:/Users/kiran/Code/insurancezone/backend
npm ci
Copy-Item .env.example .env  # First setup only; keep existing configured files
# Configure .env with your Supabase auth project and a dedicated PostgreSQL database.
npm run db:migrate
npm run start:dev

# Terminal 2: this frontend
Set-Location C:/Users/kiran/Downloads/insurancezone
npm ci
Copy-Item .env.example .env.local  # First setup only; keep existing configured files
# Set the public values below.
npm run dev
```

Frontend: `http://localhost:8081`. API: `http://localhost:3000/api/v1`. In local development Swagger is at `http://localhost:3000/docs`.

## Environment example

```dotenv
VITE_NEST_API_URL=http://localhost:3000
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-public-publishable-key
```

The API URL is an origin without `/api/v1`. The frontend and backend must use the same Supabase auth project. `VITE_*` variables are public and embedded at build time. Use HTTPS for non-local API origins. Optional `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are public-key SSR fallbacks; see `.env.example`. No database URL, JWT secret, Sheets key or service-role key belongs in the frontend environment. The old `VITE_NEST_API_ENABLED` toggle has been removed; there is no data-store fallback.

## API contract

All routes below are relative to `/api/v1` and require `Authorization: Bearer <Supabase access token>`.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | /auth/me | Verified account and API capabilities |
| GET | /auth/agents | Current account directory entry |
| GET, POST | /customers | Cursor list or create customer |
| GET, PATCH, DELETE | /customers/:id | Customer CRUD |
| GET, POST | /policies | Cursor list or create policy |
| GET, PATCH, DELETE | /policies/:id | Policy CRUD |
| GET | /workspace/policies | Cursor list including latest calls and follow-up dates |
| POST | /policies/:id/calls | Log call outcome, response, notes and follow-up |
| POST | /policies/:id/renewals | Append previous term and update policy atomically |
| GET | /renewals/count-this-month | Renewals this calendar month in Asia/Kolkata |
| POST | /imports/report | Validate and atomically import linked customers/policies |

Lists return `{ items, nextCursor }`; errors use Nest's `{ statusCode, message, error }` response. Money is sent to the API as decimal strings and normalized for UI display. Renewal requests include `expected_renewal_date`; a stale term returns HTTP 409. The UI retains optimistic updates and session-scoped rollback protection.

## Storage schema and existing records

The supplied API isolates customers and policies by the verified JWT subject (`owner_id`). It has no cross-account administrator workspace or agent assignment feature. This replaces the old frontend's shared Sheet/server-function data paths; signing in does not migrate old records.

The API owns `customers` (contacts and vehicle details), `policies` (terms and preserved source report fields), `call_logs` (call history) and `policy_terms` (previous terms). Foreign keys include owner IDs. Queue reads clear follow-ups recorded before the latest renewal. Imports preserve repeated policy numbers as separate records and validate all 49 report fields, with a limit of 500 rows. Each imported policy has a linked customer; contact details must be added when the source report omits them.

Use a dedicated database for this API. Its schema is different from deprecated Supabase application tables. Do not point migrations at an existing unrelated schema. No customer records were copied, deleted or migrated by this code change. Migrate existing records separately after confirming ownership and report mapping.

## Verification

```powershell
npm test
npx tsc --noEmit
npm run build

Set-Location C:/Users/kiran/Code/insurancezone/backend
npm test
npm run test:e2e
# Optional dedicated PostgreSQL integration check:
$env:RENEWDESK_TEST_DATABASE_URL = "postgresql://user:password@localhost:5432/test_db"
npm run test:postgres
npm run build
```

Backend HTTP tests use the compiled controllers, real DTO validation and authentication rejection, with mocked persistence and a test principal for authenticated requests. They do not require or alter a live database. Before releasing, run migrations on a dedicated staging PostgreSQL database, sign in to the frontend, and verify customer/policy edits, calls, renewal history, repeat-row imports, invalid input, and sign-out. Confirm that another account cannot read the first account's records. The change was also verified against an isolated local PostgreSQL 18 instance: both migrations, pagination, repeated-row imports, ownership, concurrent customer edits, call/follow-up reads, concurrent renewal, history, month counts and atomic rollback passed. Signed-in browser validation against your deployment still requires the staging environment.

## Production deployment

Deploy the frontend and API independently. Configure the frontend's public environment values before `npm run build`, and deploy its TanStack Start output to a compatible host (the existing Lovable build targets Cloudflare). Configure the API's `NODE_ENV=production`, `DATABASE_URL`, `SUPABASE_URL`, `FRONTEND_ORIGIN=https://your-frontend-origin`, and `PORT` in the platform's secret manager. Verify database TLS; never disable certificate verification. Use a restricted runtime database role and a separate migration role where supported.

Back up the database and run API migrations once as a release step, then start with `npm run start:prod`. Swagger is disabled in production. Terminate HTTPS at the platform/load balancer, restrict network access to PostgreSQL, and apply rate limits and an 8 MB request limit at the ingress. Health liveness is `GET /api/v1/health`. Monitor API errors, database availability, latency, pool saturation and failed writes. Do not deploy the API's `.archive/`, local `.env`, certificates or source backups.

The retired frontend data implementation and nested backend Git history were preserved locally in `C:/Users/kiran/Code/insurancezone/backend/.archive/frontend-backend-before-separation.zip` before removal.
