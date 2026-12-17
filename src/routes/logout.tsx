import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { endCacheSession } from "@/lib/session-cache";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/logout")({
  ssr: false,
  component: LogoutPage,
  head: () => ({
    meta: [{ title: "Signed out · RenewDesk" }, { name: "robots", content: "noindex" }],
  }),
});

type LogoutStatus = "signing-out" | "signed-out" | "error";

function LogoutPage() {
  const queryClient = useQueryClient();
  const attemptInProgress = useRef(false);
  const [status, setStatus] = useState<LogoutStatus>("signing-out");

  const signOut = useCallback(async () => {
    if (attemptInProgress.current) return;
    attemptInProgress.current = true;
    setStatus("signing-out");

    endCacheSession(queryClient);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setStatus("signed-out");
    } catch {
      setStatus("error");
    } finally {
      attemptInProgress.current = false;
    }
  }, [queryClient]);

  useEffect(() => {
    void signOut();
  }, [signOut]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <section
        aria-labelledby="logout-title"
        className="w-full max-w-md rounded-2xl border bg-card p-7 shadow-sm"
      >
        <div className="mb-6 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold">RenewDesk</span>
        </div>

        <div className="mb-5 flex size-12 items-center justify-center rounded-full bg-muted">
          {status === "signing-out" ? (
            <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden="true" />
          ) : status === "signed-out" ? (
            <CheckCircle2 className="size-5 text-primary" aria-hidden="true" />
          ) : (
            <LogOut className="size-5 text-destructive" aria-hidden="true" />
          )}
        </div>

        <h1 id="logout-title" className="text-2xl font-semibold tracking-tight">
          {status === "signing-out"
            ? "Signing you out"
            : status === "signed-out"
              ? "You’re signed out"
              : "Sign-out didn’t finish"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground" role="status" aria-live="polite">
          {status === "signing-out"
            ? "Securing your workspace and clearing protected data."
            : status === "signed-out"
              ? "Your session has ended. You can sign in again whenever you’re ready."
              : "Your session may still be active. Please try signing out again."}
        </p>

        {status === "signed-out" ? (
          <Button asChild className="mt-6 h-11 w-full">
            <Link to="/auth">Return to sign in</Link>
          </Button>
        ) : status === "error" ? (
          <Button className="mt-6 h-11 w-full" onClick={() => void signOut()}>
            Try signing out again
          </Button>
        ) : null}
      </section>
    </main>
  );
}
