<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## RenewDesk rules
- Urgency buckets, queue tabs and "needs call today" live in src/lib/urgency.ts (tested in src/test/urgency.test.ts); UI must not recompute them. Why: one source of truth for the call queue.
- Urgency colors are the overdue/soon/due/renewed/inactive tokens in src/styles.css, used only through StatusBadge/StatCard. Why: reserved for renewal status per design rules.
- Indian formats (₹ grouping, DD/MM/YYYY, +91 phones) only via src/lib/format.ts.
- App data is accessed only through the separately deployed NestJS backend (`C:/Users/kiran/Code/insurancezone/backend`), using `src/lib/nestjs-api.ts` and Supabase bearer authentication. Never reintroduce frontend server functions, direct Supabase data queries, Sheets connectors, or browser workspace storage for application records. This replaces the earlier Sheets/server-function architecture at the user's request.
- The API uses its existing owner-scoped PostgreSQL schema. Do not implicitly connect the API to old Sheets or legacy Supabase application tables. Moving existing records requires an explicit data migration.
- Client data access goes through TanStack Query options in src/features/<feature>/api.ts; mutations update the cache optimistically and roll back on error.
- Mark renewed records the previous term and updates the policy in one backend transaction; submit expected_renewal_date to detect stale renewals.
- Preserve the supplied backend's owner isolation: all data queries and writes scope to the verified JWT subject. The API does not expose cross-account admin/agent access.
- No status cron: urgency is derived from renewal_date at read time.
- Keep Fast Refresh reset directives on renewal mutation hooks and their dialogs; imported hook changes must remount consumers to avoid stale React hook slots during live updates.
- Signed-in workspace routes live under _authenticated; backend guards independently protect every data endpoint. Do not accept database URLs, owner IDs, or spreadsheet IDs from clients.
- Demo contact links are disabled for numbers labelled Dummy. Why: fictional numbers must not accidentally contact real people.

- Scope mutation rollbacks and invalidations to the QueryClient session generation, ending it before sign-out and on SIGNED_OUT. Why: pending writes must not repopulate cleared protected data.
