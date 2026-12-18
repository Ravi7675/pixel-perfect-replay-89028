import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { signInWithGoogle } from "@/lib/googleAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeIndianMobile, smsUnavailable, verifyDemoOtp } from "@/lib/phoneAuth";
import { phoneOtpMode } from "@/lib/phoneOtp.functions";
import { WeekdaySmiley } from "@/components/WeekdaySmiley";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — TiffinBlend" },
      { name: "description", content: "Sign in or create your TiffinBlend account." },
      { property: "og:title", content: "Sign in — TiffinBlend" },
      { property: "og:description", content: "Sign in to order tiffins." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}

function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [challenge, setChallenge] = useState<{ phone: string; demo: boolean; issuedAt: number } | null>(null);
  const [otp, setOtp] = useState("");
  const [demoVerified, setDemoVerified] = useState(false);
  const navigate = useNavigate();
  const getPhoneOtpMode = useServerFn(phoneOtpMode);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const loginEmail = email.trim();
    if (method === "phone") {
      const mobile = normalizeIndianMobile(phone);
      if (!mobile) return void toast.error("Enter a valid 10-digit mobile number");
      setBusy(true);
      try {
        if (challenge) {
          if (!/^\d{6}$/.test(otp)) return void toast.error("Enter the 6-digit OTP");
          if (challenge.demo) {
            if (!verifyDemoOtp(otp, challenge.issuedAt, Date.now())) return void toast.error("Invalid or expired demo OTP. Send a new OTP to try again.");
            setDemoVerified(true);
            return;
          }
          const { data, error } = await supabase.auth.verifyOtp({ phone: challenge.phone, token: otp, type: "sms" });
          if (error) return void toast.error(error.message);
          if (!data.session || !data.user) return void toast.error("Verification did not create a session. Please try again.");
          if (mode === "signup") {
            const { error: profileError } = await supabase.from("profiles").update({ full_name: name.trim(), phone: challenge.phone }).eq("id", data.user.id);
            if (profileError) toast.error("Signed in, but your profile could not be saved. Update it in Account.");
          }
          navigate({ to: "/account" });
        } else {
          const fullPhone = `+91${mobile}`;
          const configuration = await getPhoneOtpMode();
          if (configuration.demo) {
            setChallenge({ phone: fullPhone, demo: true, issuedAt: Date.now() });
            setOtp("");
            return;
          }
          const { error } = await supabase.auth.signInWithOtp({ phone: fullPhone, options: { shouldCreateUser: mode === "signup", ...(mode === "signup" ? { data: { full_name: name.trim(), phone: fullPhone } } : {}) } });
          if (error && !smsUnavailable(error.code, error.message)) return void toast.error(error.message);
          setChallenge({ phone: fullPhone, demo: Boolean(error), issuedAt: Date.now() });
          setOtp("");
        }
      } catch {
        toast.error("Could not contact the sign-in service. Please try again.");
      } finally { setBusy(false); }
      return;
    }
    setBusy(true);
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: loginEmail, password,
        options: { emailRedirectTo: window.location.origin, data: { full_name: name } },
      });
      setBusy(false);
      if (error) return void toast.error(error.message);
      if (data.session) navigate({ to: "/account" });
      else setSent(true);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      setBusy(false);
      if (error) return void toast.error(error.message);
      navigate({ to: "/account" });
    }
  };

  const google = async () => {
    setBusy(true);
    try {
      const r = await signInWithGoogle(window.location.origin);
      if (r.error) return void toast.error("Google sign-in failed. Please try again.");
      if ("redirected" in r && r.redirected) return;
      navigate({ to: "/account" });
    } catch {
      toast.error("Could not contact Google sign-in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="px-6 pt-24 text-center">
        <div className="text-5xl" aria-hidden>📩</div>
        <h1 className="mt-4 text-xl font-bold">Check your email</h1>
        <p className="mt-2 text-sm text-muted-foreground">We sent a confirmation link to {email}. Tap it to finish creating your account.</p>
      </div>
    );
  }

  if (demoVerified) return (
    <div className="space-y-4 px-5 pt-10">
      <p className="text-3xl font-extrabold text-primary">TiffinBlend<WeekdaySmiley /></p>
      <h1 className="text-xl font-bold">Demo OTP verified</h1>
      <p className="text-sm text-muted-foreground">No SMS was sent and no real account was signed in. Use Email or Google to place a real order.</p>
      <Button className="w-full" onClick={() => { setDemoVerified(false); setChallenge(null); setOtp(""); setMethod("email"); }}>Continue with Email</Button>
      <Button variant="outline" className="w-full" onClick={() => navigate({ to: "/" })}>Browse kitchens</Button>
    </div>
  );

  return (
    <div className="px-5 pt-10">
      <p className="text-3xl font-extrabold text-primary">TiffinBlend<WeekdaySmiley /></p>
      <h1 className="mt-2 text-xl font-bold">{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div role="tablist" aria-label="Sign in with" className="grid grid-cols-2 rounded-xl bg-muted p-1 text-sm font-semibold">
          {(["email", "phone"] as const).map((m) => (
            <Button key={m} type="button" variant="ghost" role="tab" aria-selected={method === m} disabled={busy} onClick={() => { setMethod(m); setChallenge(null); setOtp(""); }}
              className={`rounded-lg py-2 transition ${method === m ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}>
              {m === "email" ? "Email" : "Mobile Number"}
            </Button>
          ))}
        </div>
        {mode === "signup" && (
          <div><Label htmlFor="name">Full name</Label><Input id="name" required value={name} onChange={(e) => setName(e.target.value)} /></div>
        )}
        {method === "email" ? (
          <div><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        ) : (
          <div>
            <Label htmlFor="phone">Mobile number</Label>
            <div className="flex items-center gap-2">
              <span className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm font-semibold">+91</span>
              <Input id="phone" type="tel" inputMode="numeric" maxLength={24} required disabled={Boolean(challenge)} autoComplete="tel-national" placeholder="98450 12345" value={phone} onChange={(e) => setPhone(e.target.value)} onBlur={() => setPhone(phone.replace(/\D/g, "").slice(-10))} />
            </div>
          </div>
        )}
        {method === "email" && <div><Label htmlFor="password">Password</Label><Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></div>}
        {method === "phone" && challenge && (
          <div className="space-y-2">
            <Label htmlFor="otp">6-digit OTP</Label>
            <Input id="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} />
            {challenge.demo ? <p className="inline-block rounded-lg border border-primary/30 bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground">Beta Demo OTP: Enter 123456 to continue</p> : <p className="text-xs text-muted-foreground">{`Enter the code sent to ${challenge.phone}`}</p>}
            {challenge.demo && <p className="text-xs text-muted-foreground">SMS isn’t configured. Demo verification won’t sign in to a real account.</p>}
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { setChallenge(null); setOtp(""); }}>Change number / Send new OTP</Button>
          </div>
        )}
        <Button type="submit" className="h-11 w-full font-bold" disabled={busy}>{busy ? "Please wait…" : method === "phone" ? challenge ? "Verify & Continue" : "Send OTP" : mode === "signin" ? "Sign in" : "Sign up"}</Button>
      </form>
      <div className="my-4 text-center text-xs text-muted-foreground">or</div>
      <Button type="button" variant="outline" onClick={google} disabled={busy} className="h-11 w-full">
        <GoogleLogo /> Continue with Google
      </Button>
      <Button variant="link" className="mt-6 w-full text-center text-sm font-semibold text-primary" disabled={busy} onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setChallenge(null); setOtp(""); }}>
        {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
      </Button>
    </div>
  );
}
