import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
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

function Doorsteps() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [label, setLabel] = useState<(typeof LABELS)[number]>("Home");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [area, setArea] = useState<string>(DEFAULT_AREA);
  const { place } = useCustomerPlace();
  const [edited, setEdited] = useState(false);
  useEffect(() => {
    if (place && !edited) { setAddress(place.address); setArea(place.hub); }
  }, [place, edited]);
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
    const { error } = await supabase.from("doorsteps").insert({ user_id: user.id, label, address, landmark, area });
    if (error) return void toast.error(error.message);
    setAddress(""); setLandmark("");
    toast.success("Doorstep saved");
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
          <div className="min-w-0"><p className="font-bold">{a.label}</p><p className="text-muted-foreground">{a.address}{a.landmark ? `, near ${a.landmark}` : ""}, {a.area}</p></div>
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
        {place && <p className="text-xs text-muted-foreground">Location suggestion only — add your flat / house number and confirm a supported delivery area.</p>}
        <div><Label htmlFor="addr">Flat / House no., Building, Street</Label><Input id="addr" required value={address} onChange={(e) => { setEdited(true); setAddress(e.target.value); }} /></div>
        <div><Label htmlFor="lm">Landmark (optional)</Label><Input id="lm" value={landmark} onChange={(e) => setLandmark(e.target.value)} /></div>
        <div>
          <Label htmlFor="area">Area</Label>
          <select id="area" value={area} onChange={(e) => { setEdited(true); setArea(e.target.value); }} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm">
            {AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <Button type="submit" className="w-full">Save Doorstep</Button>
      </form>
    </div>
  );
}
