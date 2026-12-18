import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
const request = vi.fn();

beforeEach(() => {
  vi.resetModules();
  request.mockReset();
  vi.stubEnv("VITE_NEST_API_URL", "https://api.example.com");
  vi.stubGlobal("fetch", request);
  auth.getSession.mockResolvedValue({
    data: { session: { access_token: "test-access-token" } },
    error: null,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Authenticated API transport", () => {
  it("sends the signed-in token and JSON body only to the configured API", async () => {
    request.mockResolvedValue(new Response(JSON.stringify({ ok: true })));
    const { nestApiRequest } = await import("@/lib/nestjs-api");
    await expect(nestApiRequest("/policies", { method: "POST", body: "{}" })).resolves.toEqual({
      ok: true,
    });
    const [url, options] = request.mock.calls[0]!;
    expect(url).toBe("https://api.example.com/api/v1/policies");
    expect(options.headers.get("Authorization")).toBe("Bearer test-access-token");
    expect(options.headers.get("Content-Type")).toBe("application/json");
    expect(options).toMatchObject({ credentials: "omit", cache: "no-store", redirect: "error" });
  });
  it("does not send a request after sign-out", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    const { nestApiRequest } = await import("@/lib/nestjs-api");
    await expect(nestApiRequest("/customers")).rejects.toThrow("Sign in");
    expect(request).not.toHaveBeenCalled();
  });
  it("keeps validation errors and HTTP status available to callers", async () => {
    request.mockResolvedValue(
      new Response(JSON.stringify({ message: ["Invalid date.", "Invalid amount."] }), {
        status: 400,
      }),
    );
    const { nestApiRequest } = await import("@/lib/nestjs-api");
    await expect(nestApiRequest("/policies")).rejects.toMatchObject({
      status: 400,
      message: "Invalid date. Invalid amount.",
    });
  });
  it("supports successful empty responses", async () => {
    request.mockResolvedValue(new Response(null, { status: 204 }));
    const { nestApiRequest } = await import("@/lib/nestjs-api");
    await expect(nestApiRequest("/customers/id", { method: "DELETE" })).resolves.toBeUndefined();
  });
  it("rejects remote HTTP origins before obtaining a token", async () => {
    vi.stubEnv("VITE_NEST_API_URL", "http://api.example.com");
    const { nestApiRequest } = await import("@/lib/nestjs-api");
    await expect(nestApiRequest("/customers")).rejects.toThrow("HTTPS origin");
    expect(request).not.toHaveBeenCalled();
  });
});
