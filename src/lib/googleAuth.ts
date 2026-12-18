import { createLovableAuth } from "@lovable.dev/cloud-auth-js";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

// The broker must run on a Lovable-served address, not the Vercel frontend.
export const GOOGLE_BROKER_URL =
  "https://pixel-perfect-replay-89028.lovable.app/~oauth/initiate";

export function usesExternalGoogleBroker(origin: string) {
  return origin === "https://tiffinblend.com" || origin === "https://www.tiffinblend.com";
}

export async function signInWithGoogle(origin: string) {
  if (!usesExternalGoogleBroker(origin)) {
    return lovable.auth.signInWithOAuth("google", { redirect_uri: origin });
  }

  const auth = createLovableAuth({ oauthBrokerUrl: GOOGLE_BROKER_URL });
  const result = await auth.signInWithOAuth("google", { redirect_uri: origin });
  if (result.error || result.redirected) return result;

  // The SDK owns iframe/popup state validation. Full-page returns are handled
  // by the existing client's detectSessionInUrl, just like managed sign-in.
  const { error } = await supabase.auth.setSession(result.tokens);
  if (error) return { error };
  return result;
}