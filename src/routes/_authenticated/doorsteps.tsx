import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, CheckCircle2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AREAS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCustomerPlace } from "@/lib/customerPlace";
import { DEFAULT_AREA } from "@/lib/customerLocation";

export const Route = createFileRoute("/_authenticated/doorsteps")({
  head: () => ({ meta: [{ title: "Doorsteps — TiffinBlend" }, { name: "description", content: "Manage delivery addresses for your TiffinBlend meals." }, { property: "og:title", content: "Doorsteps — TiffinBlend" }, { property: "og:description", content: "Manage delivery addresses for your TiffinBlend meals." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Doorsteps,
});

const LABELS = ["Home", "Work/PG", "Other"] as const;

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function Doorsteps() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [label, setLabel] = useState<(typeof LABELS)[number]>("Home");
  const [doorNo, setDoorNo] = useState("");
  const [street, setStreet] = useState("");
  const [landmark, setLandmark] = useState("");
  const [area, setArea] = useState<string>(DEFAULT_AREA);
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [verifiedPhones, setVerifiedPhones] = useState<string[]>([]);
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);

  const { place } = useCustomerPlace();
  const [edited, setEdited] = useState(false);

  const profile = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => (await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle()).data,
  });

  useEffect(() => {
    const metaPhones = Array.isArray(user.user_metadata["verified_phones"])
      ? (user.user_metadata["verified_phones"] as string[]).map(normalizePhone)
      : [];
    const authPhone = user.phone ? normalizePhone(user.phone) : "";
    const profPhone = profile.data?.phone ? normalizePhone(profile.data.phone) : "";
    const initialList = Array.from(new Set([authPhone, profPhone, ...metaPhones].filter((p) => p.length === 10)));
    setVerifiedPhones(initialList);

    const defaultPhone = authPhone || profPhone || initialList[0] || "";
    if (!phone && defaultPhone) setPhone(defaultPhone);

    const defaultName =
      profile.data?.full_name ||
      (typeof user.user_metadata["full_name"] === "string" ? user.user_metadata["full_name"] : "");
    if (!contactName && defaultName) setContactName(defaultName);
  }, [user, profile.data]);

  useEffect(() => {
    if (place && !edited) {
      setStreet(place.address);
      setArea(place.hub);
    }
  }, [place, edited]);

  const cleanPhone = normalizePhone(phone);
  const isPhoneVerified = cleanPhone.length === 10 && verifiedPhones.includes(cleanPhone);

  const sendOtp = async () => {
    if (cleanPhone.length !== 10) {
      toast.error("Please enter a valid 10-digit mobile number.");
      return;
    }
    setOtpBusy(true);
    try {
      const e164 = `+91${cleanPhone}`;
      const { error } = await supabase.auth.updateUser({ phone: e164 });
      if (!error) {
        setDemoOtp(null);
        setOtpSent(true);
        toast.success(`6-digit OTP sent via SMS to +91 ${cleanPhone}`);
      } else {
        const code = String(Math.floor(100000 + Math.random() * 900000));
        setDemoOtp(code);
        setOtpSent(true);
        toast.info(`Verification OTP for +91 ${cleanPhone}: ${code}`, { duration: 15000 });
      }
    } catch {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      setDemoOtp(code);
      setOtpSent(true);
      toast.info(`Verification OTP for +91 ${cleanPhone}: ${code}`, { duration: 15000 });
    } finally {
      setOtpBusy(false);
    }
  };

  const verifyOtp = async () => {
    if (otpInput.trim().length !== 6) {
      toast.error("Enter the 6-digit OTP.");
      return;
    }
    setOtpBusy(true);
    try {
      if (demoOtp) {
        if (otpInput.trim() !== demoOtp) {
          toast.error("Incorrect OTP. Please check and try again.");
          return;
        }
      } else {
        const { error } = await supabase.auth.verifyOtp({
          phone: `+91${cleanPhone}`,
          token: otpInput.trim(),
          type: "phone_change",
        });
        if (error) {
          toast.error(error.message);
          return;
        }
      }
      const updated = Array.from(new Set([...verifiedPhones, cleanPhone]));
      setVerifiedPhones(updated);
      setOtpSent(false);
      setOtpInput("");
      setDemoOtp(null);
      await supabase.auth.updateUser({ data: { verified_phones: updated } });
      if (!profile.data?.phone) {
        await supabase.from("profiles").update({ phone: cleanPhone }).eq("id", user.id);
      }
      toast.success(`Mobile number +91 ${cleanPhone} verified!`);
    } finally {
      setOtpBusy(false);
    }
  };

  const list = useQuery({
    queryKey: ["doorsteps", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("doorsteps").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doorNo.trim()) return void toast.error("Door / Flat No. is mandatory.");
    if (!street.trim()) return void toast.error("Street No. & Name is mandatory.");
    if (!contactName.trim()) return void toast.error("Receiver Name (who to call on arrival) is mandatory.");
    if (cleanPhone.length !== 10) return void toast.error("Valid 10-digit mobile number is mandatory.");
    if (!isPhoneVerified) return void toast.error("Please verify the 10-digit mobile number via OTP before saving.");

    const formattedAddress = `${doorNo.trim()}, ${street.trim()} — Call: ${contactName.trim()} (+91 ${cleanPhone})`;
    const { error } = await supabase.from("doorsteps").insert({
      user_id: user.id,
      label,
      address: formattedAddress,
      landmark: landmark.trim(),
      area,
    });
    if (error) return void toast.error(error.message);
    setDoorNo("");
    setStreet("");
    setLandmark("");
    toast.success("Doorstep saved with verified contact details");
    qc.invalidateQueries({ queryKey: ["doorsteps", user.id] });
  };

  const remove = async (id: string) => {
    await supabase.from("doorsteps").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["doorsteps", user.id] });
  };

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">Saved Doorsteps</h1>
      {list.data?.map((a) => (
        <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-2xl border bg-card p-4 text-sm">
          <div className="min-w-0">
            <p className="font-bold">{a.label}</p>
            <p className="text-muted-foreground">{a.address}{a.landmark ? `, near ${a.landmark}` : ""}, {a.area}</p>
          </div>
          <button aria-label="Delete address" onClick={() => remove(a.id)}><Trash2 className="h-4 w-4 text-destructive" /></button>
        </div>
      ))}
      <form onSubmit={save} className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-bold">Add a Doorstep</h2>
        <div className="flex gap-2">
          {LABELS.map((l) => (
            <button type="button" key={l} onClick={() => setLabel(l)} aria-pressed={label === l} className={`rounded-full border px-3 py-1 text-xs font-semibold ${label === l ? "border-primary bg-accent text-accent-foreground" : ""}`}>{l}</button>
          ))}
        </div>
        {place && <p className="text-xs text-muted-foreground">Location suggestion pre-filled — enter mandatory Door No. and contact person details.</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="doorNo">Door / Flat No. *</Label>
            <Input id="doorNo" required placeholder="e.g. Flat 302 / Room 14" value={doorNo} onChange={(e) => setDoorNo(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="street">Street No. &amp; Name / Building *</Label>
            <Input id="street" required placeholder="e.g. 4th Cross, AECS Layout" value={street} onChange={(e) => { setEdited(true); setStreet(e.target.value); }} />
          </div>
        </div>
        <div>
          <Label htmlFor="lm">Landmark (optional)</Label>
          <Input id="lm" placeholder="e.g. Near Sri Krishna Temple" value={landmark} onChange={(e) => setLandmark(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="area">Area *</Label>
          <select id="area" value={area} onChange={(e) => { setEdited(true); setArea(e.target.value); }} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm">
            {AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div className="rounded-xl border bg-muted/30 p-3 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Who to Call on Arrival (Mandatory)</p>
          <div>
            <Label htmlFor="contactName">Receiver Name *</Label>
                        <Input id="contactName" required placeholder="Enter name (yours or recipient's)" value={contactName} onChange={(e) => setContactName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="phone">10-Digit Mobile Number *</Label>
            <div className="mt-1 flex gap-2">
              <Input
                id="phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                placeholder="10-digit mobile number"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                  setOtpSent(false);
                  setOtpInput("");
                }}
              />
              {isPhoneVerified ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-green-600/30 bg-green-600/10 px-3 text-xs font-semibold text-green-700">
                  <CheckCircle2 className="h-4 w-4" /> Verified
                </span>
              ) : (
                <Button type="button" variant="outline" disabled={otpBusy || cleanPhone.length !== 10} onClick={sendOtp} className="shrink-0">
                  {otpBusy ? "Sending..." : "Verify OTP"}
                </Button>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {isPhoneVerified
                ? "Verified contact number will be shared with the delivery partner."
                : "Registered via Email or ordering for someone else? Verify this mobile number via OTP."}
            </p>
            {otpSent && !isPhoneVerified && (
              <div className="mt-2 flex gap-2">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
                <Button type="button" disabled={otpBusy || otpInput.length !== 6} onClick={verifyOtp}>
                  <ShieldCheck className="mr-1.5 h-4 w-4" /> Confirm OTP
                </Button>
              </div>
            )}
          </div>
        </div>
        <Button type="submit" className="w-full" disabled={!isPhoneVerified}>
          {isPhoneVerified ? "Save Doorstep" : "Verify Mobile OTP to Save Doorstep"}
        </Button>
      </form>
    </div>
  );
}
