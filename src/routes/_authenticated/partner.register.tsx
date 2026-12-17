import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { KitchenApprovalBadge } from "@/components/KitchenApprovalBadge";
import { KitchenFastApproval } from "@/components/KitchenFastApproval";
import { useKitchenApproval } from "@/lib/useKitchenApproval";
import { useQueryClient } from "@tanstack/react-query";
import { AREAS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/partner/register")({
  head: () => ({ meta: [{ title: "Register Your Kitchen — TiffinBlend" }, { name: "description", content: "Apply to become a TiffinBlend home-style kitchen partner." }, { property: "og:title", content: "Register Your Kitchen — TiffinBlend" }, { property: "og:description", content: "Apply to become a TiffinBlend home-style kitchen partner." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Register,
});

function Register() {
  const { user } = Route.useRouteContext();
  const applications = useKitchenApproval(user.id);
  const qc = useQueryClient();
  const [done, setDone] = useState(false);
  const [f, setF] = useState({ name: "", area: "Whitefield", phone: "", veg: "veg", fssai: "", menu: "", cuisine: "" });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{14}$/.test(f.fssai)) return void toast.error("FSSAI number must be 14 digits");
    const { error } = await supabase.from("kitchens").insert({
      owner_id: user.id, name: f.name, area: f.area, phone: f.phone, is_pure_veg: f.veg === "veg",
      fssai_number: f.fssai, menu_details: f.menu, cuisine: f.cuisine || "Home-style", status: "pending", is_open: false,
    });
    if (error) return void toast.error(error.message);
    toast.success("Kitchen application submitted — Pending Admin Review");
    qc.invalidateQueries({ queryKey: ["kitchen-applications", user.id] });
    setDone(true);
  };
  if (done || applications.data?.length) return (
    <div className="p-8 text-center">
      {applications.data?.length ? applications.data.map(k => <div key={k.id} className="mb-3"><h2 className="font-bold">{k.name}</h2><KitchenApprovalBadge status={k.status} />{k.status === "pending" && <KitchenFastApproval name={k.name} area={k.area} />}</div>) : <><KitchenApprovalBadge status="pending" /><KitchenFastApproval name={f.name} area={f.area} /></>}
      <h1 className="mt-3 text-xl font-bold">Your Kitchen Application</h1>
      <p className="mt-1 text-sm text-muted-foreground">We'll review your kitchen soon. Once approved you can manage it from Kitchen Partner View.</p>
      <Link to="/partner/kitchen" className="mt-4 inline-block font-semibold text-primary">Kitchen Partner View</Link>
    </div>
  );
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form onSubmit={submit} className="space-y-3 p-4">
      <h1 className="text-xl font-extrabold">Register Your Kitchen</h1>
      <p className="text-sm text-muted-foreground">0% commission introductory offer.</p>
      <div><Label htmlFor="kn">Kitchen Name</Label><Input id="kn" required value={f.name} onChange={set("name")} /></div>
      <div><Label htmlFor="ka">Area</Label><select id="ka" value={f.area} onChange={set("area")} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm">{AREAS.map((a) => <option key={a}>{a}</option>)}</select></div>
      <div><Label htmlFor="kp">Phone</Label><Input id="kp" type="tel" required value={f.phone} onChange={set("phone")} /></div>
      <div><Label htmlFor="kc">Cuisine</Label><Input id="kc" placeholder="e.g. South Indian" value={f.cuisine} onChange={set("cuisine")} /></div>
      <div><Label htmlFor="kv">Food Type</Label><select id="kv" value={f.veg} onChange={set("veg")} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="veg">Pure Veg</option><option value="nonveg">Veg & Non-Veg</option></select></div>
      <div><Label htmlFor="kf">FSSAI Number</Label><Input id="kf" required inputMode="numeric" value={f.fssai} onChange={set("fssai")} /></div>
      <div><Label htmlFor="km">Menu Details</Label><Textarea id="km" required value={f.menu} onChange={set("menu")} placeholder="List dishes with prices" /></div>
      <Button type="submit" className="w-full">Submit for Approval</Button>
    </form>
  );
}
