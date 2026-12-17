# insurancezone-frontend-

RenewDesk frontend built with TanStack Start, React, TypeScript, and Tailwind CSS.

## Development

Requirements are Node.js 22 and npm.

```sh
npm ci
npm run dev
```

The Vite app runs on port 8081. Signed-in pages use Supabase authentication and server functions. App data is read from and written to the configured RenewDesk Google Sheet. Do not enable local browser storage for production data.

## Environment

Copy `.env.example` to `.env.local` for local development and supply values through the deployment secret manager in production.

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
LOVABLE_API_KEY=
GOOGLE_SHEETS_API_KEY=
```

The Supabase service-role key, Lovable key, and Google Sheets key are server-only secrets. Never expose them in browser variables or commit `.env`, `.env.local`, service credentials, source reports, or customer exports. The optional `VITE_NEST_API_ENABLED` and `VITE_NEST_API_URL` variables are documented in `.env.example`.

Import and other data operations require both `LOVABLE_API_KEY` and `GOOGLE_SHEETS_API_KEY` on the server. The Google account behind the Sheets connection must also have access to the RenewDesk spreadsheet configured in `src/lib/sheets.server.ts`. Restart the development server after changing `.env.local`.

## Importing reports

The Import page accepts the original HTML-based `.xls` Business Report with all 49 expected fields, up to 500 rows and 4 MB. Rows are validated before submission. Repeated policy numbers are imported as separate records. Each imported policy creates a customer row. Contact numbers must be added separately when they are not in the report.

## Checks

```sh
npm test
npx tsc --noEmit
npm run build
```

The connected NestJS API in `backend/` is a separate project and is not enabled by default. See [`backend/README.md`](backend/README.md).
