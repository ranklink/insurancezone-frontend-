import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { nestApiEnabled } from "@/lib/nestjs-api";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { CalendarClock, FileText, LayoutDashboard, ShieldCheck, Upload, Users } from "lucide-react";
export const Route = createFileRoute("/_authenticated")({
  // Session storage is browser-side; validate before child loaders run.
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: WorkspaceLayout,
});
const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/renewals", label: "Renewals", icon: CalendarClock },
  { to: "/policies", label: "Policies", icon: FileText },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/import", label: "Import", icon: Upload },
] as const;
function WorkspaceLayout() {
  const navigate = useNavigate();
  const signOut = () => navigate({ to: "/logout" });
  return (
    <div className="min-h-screen bg-background md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r bg-sidebar p-4 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="size-4" />
          </span>
          <span className="text-lg font-semibold">RenewDesk</span>
        </div>
        <nav className="space-y-1">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="flex min-h-11 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground hover:bg-accent"
              activeProps={{ className: "bg-accent text-accent-foreground" }}
            >
              <n.icon className="size-4" />
              {n.label}
            </Link>
          ))}
        </nav>
        <p className="mt-auto border-t px-2 pt-4 text-sm text-muted-foreground">
          {nestApiEnabled ? "NestJS API" : "Connected workspace"}
        </p>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center gap-2 border-b bg-card px-4 py-3 md:hidden">
          <ShieldCheck className="size-5 text-primary" />
          <span className="font-semibold">RenewDesk</span>
        </header>
        <div className="flex items-center justify-between gap-3 border-b bg-muted px-4 py-3 text-sm text-muted-foreground md:px-8">
          {nestApiEnabled ? (
            <>
              <span>
                NestJS backend · Customers and policies load from the API. Some actions are not yet
                supported.
              </span>
              <Button variant="outline" className="min-h-11 shrink-0" onClick={signOut}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <span>Signed in · Customer and policy data sync to your connected workspace</span>
              <Button variant="outline" className="min-h-11 shrink-0" onClick={signOut}>
                Sign out
              </Button>
            </>
          )}
        </div>
        <main className="mx-auto w-full max-w-[1200px] px-4 pb-24 pt-5 md:px-8 md:pb-10 md:pt-8">
          <Outlet />
        </main>
      </div>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card md:hidden"
      >
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs text-muted-foreground"
            activeProps={{ className: "text-primary font-medium" }}
          >
            <n.icon className="size-5" />
            {n.label === "Dashboard" ? "Today" : n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
