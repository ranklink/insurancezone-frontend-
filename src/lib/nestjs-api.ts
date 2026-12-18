import { supabase } from "@/integrations/supabase/client";

const apiBaseUrl = import.meta.env["VITE_NEST_API_URL"]?.replace(/\/+$/, "");

export class NestApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "NestApiError";
  }
}

export async function nestApiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!apiBaseUrl) throw new Error("Set VITE_NEST_API_URL to connect the NestJS backend.");
  const base = new URL(apiBaseUrl);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  if (
    base.origin !== apiBaseUrl ||
    (base.protocol !== "https:" && !(local && base.protocol === "http:"))
  ) {
    throw new Error("VITE_NEST_API_URL must be an HTTPS origin (HTTP is allowed on localhost).");
  }
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Invalid API path.");
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  if (error) throw new Error("Could not verify your session. Sign in again.");
  if (!session?.access_token) throw new Error("Sign in before using the NestJS backend.");

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${session.access_token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
    ...init,
    headers,
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: init.signal
      ? AbortSignal.any([init.signal, AbortSignal.timeout(30_000)])
      : AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    let message = `Backend request failed (${response.status}).`;
    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (payload.message)
        message = Array.isArray(payload.message) ? payload.message.join(" ") : payload.message;
    } catch {
      /* Keep the status-based message for non-JSON responses. */
    }
    throw new NestApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function nestApiList<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  return collectCursorPages(async (cursor) => {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return nestApiRequest<{ items: T[]; nextCursor: string | null }>(
      `${path}${query}`,
      signal ? { signal } : {},
    );
  });
}

export async function collectCursorPages<T>(
  fetchPage: (cursor: string | null) => Promise<{ items: T[]; nextCursor: string | null }>,
): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | null = null;
  const visited = new Set<string>();
  do {
    const page = await fetchPage(cursor);
    items.push(...page.items);
    cursor = page.nextCursor;
    if (cursor && visited.has(cursor)) throw new Error("The API returned a repeated page cursor.");
    if (cursor) visited.add(cursor);
  } while (cursor);
  return items;
}
