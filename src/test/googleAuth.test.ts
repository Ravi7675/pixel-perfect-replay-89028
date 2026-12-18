import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  external: vi.fn(),
  managed: vi.fn(),
  setSession: vi.fn(),
}));
vi.mock("@lovable.dev/cloud-auth-js", () => ({ createLovableAuth: mocks.create }));
vi.mock("@/integrations/lovable/index", () => ({
  lovable: { auth: { signInWithOAuth: mocks.managed } },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { setSession: mocks.setSession } },
}));

import { GOOGLE_BROKER_URL, signInWithGoogle, usesExternalGoogleBroker } from "@/lib/googleAuth";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.create.mockReturnValue({ signInWithOAuth: mocks.external });
  mocks.external.mockResolvedValue({ error: null, redirected: true });
  mocks.managed.mockResolvedValue({ error: null, redirected: true });
  mocks.setSession.mockResolvedValue({ error: null });
});

describe("Google sign-in hosting", () => {
  it.each(["https://tiffinblend.com", "https://www.tiffinblend.com"])(
    "starts at the published broker and returns to %s",
    async (origin) => {
      await signInWithGoogle(origin);
      expect(mocks.create).toHaveBeenCalledWith({ oauthBrokerUrl: GOOGLE_BROKER_URL });
      expect(mocks.external).toHaveBeenCalledWith("google", { redirect_uri: origin });
      expect(mocks.managed).not.toHaveBeenCalled();
      expect(mocks.setSession).not.toHaveBeenCalled();
    },
  );

  it.each(["https://pixel-perfect-replay-89028.lovable.app", "http://localhost:8080"])(
    "preserves the existing managed flow on %s",
    async (origin) => {
      await signInWithGoogle(origin);
      expect(mocks.managed).toHaveBeenCalledWith("google", { redirect_uri: origin });
      expect(mocks.create).not.toHaveBeenCalled();
    },
  );

  it("matches only the two exact HTTPS production origins", () => {
    expect(usesExternalGoogleBroker("https://tiffinblend.com.evil.example")).toBe(false);
    expect(usesExternalGoogleBroker("http://tiffinblend.com")).toBe(false);
  });

  it("establishes the session only after the SDK returns verified popup tokens", async () => {
    const tokens = { access_token: "test-access", refresh_token: "test-refresh" };
    mocks.external.mockResolvedValue({ error: null, tokens });
    await signInWithGoogle("https://www.tiffinblend.com");
    expect(mocks.setSession).toHaveBeenCalledWith(tokens);
  });

  it("does not navigate past a returned session error", async () => {
    mocks.external.mockResolvedValue({ error: null, tokens: {} });
    const error = new Error("Session rejected");
    mocks.setSession.mockResolvedValue({ error });
    expect(await signInWithGoogle("https://www.tiffinblend.com")).toEqual({ error });
  });

  it("does not establish a session on an OAuth error", async () => {
    const error = new Error("Sign in was cancelled");
    mocks.external.mockResolvedValue({ error });
    expect(await signInWithGoogle("https://tiffinblend.com")).toEqual({ error });
    expect(mocks.setSession).not.toHaveBeenCalled();
  });
});