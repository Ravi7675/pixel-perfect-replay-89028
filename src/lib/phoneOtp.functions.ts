import { createServerFn } from "@tanstack/react-start";

/** Read only public provider settings; never issue a session for a demo code. */
export const phoneOtpMode = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Sign-in configuration is unavailable");
  const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/settings`, { headers: { apikey: key } });
  if (!response.ok) throw new Error("Could not check SMS availability. Please try again.");
  const settings: { external?: { phone?: boolean } } = await response.json();
  if (typeof settings.external?.phone !== "boolean") throw new Error("Could not check SMS availability. Please try again.");
  return { demo: !settings.external.phone };
});