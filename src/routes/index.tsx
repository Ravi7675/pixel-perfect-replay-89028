import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { lookupLocation } from "@/lib/geocoding.functions";
import { useCustomerPlace } from "@/lib/customerPlace";
import { z } from "zod";
import { Star, Clock, Info } from "lucide-react";
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { RollingSearch } from "@/components/RollingSearch";
import { FoodSearchOverlay } from "@/components/FoodSearchOverlay";
import { Switch } from "@/components/ui/switch";
import { useVegMode } from "@/lib/vegMode";
import { parseBuddyInvite } from "@/lib/homestyle";
import { useCart } from "@/lib/cart";
import { matchesKitchen } from "@/lib/foodSearch";
import { HeaderGreeting } from "@/components/HeaderGreeting";
import { LocationPicker } from "@/components/LocationPicker";
import { AREA_STORAGE_KEY, DEFAULT_AREA, savedArea, placeFromGeocode } from "@/lib/customerLocation";
import { kitchensQuery } from "@/lib/queries";
import { inr } from "@/lib/pricing";
import { VegMark } from "@/components/VegMark";
import { FoodImage } from "@/components/FoodImage";

const search = z.object({
  area: z.string().optional(),
  q: z.string().optional(),
  f: z.string().optional(),
  buddy: z.string().optional(), bk: z.string().optional(), bd: z.string().optional(), bt: z.string().optional(),
});

const CHIPS = [
  { id: "veg", label: "Pure Veg" },
  { id: "nonveg", label: "Non-Veg" },
  { id: "top", label: "Top Rated 4.0+" },
  { id: "u150", label: "Under ₹150" },
];

export const Route = createFileRoute("/")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "TiffinBlend — Tiffins in Whitefield & Marathahalli" },
      { name: "description", content: "Find home-style tiffin kitchens near you in Bengaluru." },
      { property: "og:title", content: "TiffinBlend" },
      { property: "og:description", content: "Home-style tiffins delivered across Bengaluru." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(kitchensQuery()),
  component: Home,
});

function Home() {
  const { area = DEFAULT_AREA, q = "", f = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: kitchens } = useSuspenseQuery(kitchensQuery());
  const inviteSearch = Route.useSearch();
  const { setSickDay, buddyInvite, setBuddyInvite } = useCart();
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => { const invite = parseBuddyInvite(inviteSearch); if (invite) setBuddyInvite(invite); }, [inviteSearch.buddy, inviteSearch.bk, inviteSearch.bd, inviteSearch.bt, setBuddyInvite]);
  const { vegMode, setVegMode } = useVegMode();
  const { place, setPlace } = useCustomerPlace();
  const lookup = useServerFn(lookupLocation);
  const { mutateAsync: findLocation } = useMutation({ mutationFn: lookup });
  const activeAreas = kitchens.filter((k) => k.is_open).map((k) => k.area);

  useEffect(() => {
    let cancelled = false;
    const selectArea = (nextArea: string) => {
      if (cancelled) return;
      try {
        localStorage.setItem(AREA_STORAGE_KEY, nextArea);
      } catch {
        // Location selection still works when browser storage is unavailable.
      }
      void navigate({ to: ".", search: (current) => ({ ...current, area: nextArea }), replace: true });
    };

    let stored: string | null = null;
    try {
      stored = localStorage.getItem(AREA_STORAGE_KEY);
    } catch {
      // Treat unavailable storage as a first visit.
    }
    const existing = savedArea(stored);
    if (existing) {
      selectArea(existing);
      return () => {
        cancelled = true;
      };
    }

    const useDefault = () => selectArea(DEFAULT_AREA);
    if (!navigator.geolocation) {
      useDefault();
    } else {
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          try {
            const result = await findLocation({ data: { mode: "reverse", latitude: coords.latitude, longitude: coords.longitude } });
            if (cancelled) return;
            const next = placeFromGeocode(result.results[0]?.address ?? {}, coords.latitude, coords.longitude, kitchens.filter((k) => k.is_open).map((k) => k.area));
            setPlace(next);
            selectArea(next.hub);
            if (result.error) toast.info(result.error);
          } catch { if (!cancelled) useDefault(); }
        },
        useDefault,
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
      );
    }

    return () => {
      cancelled = true;
    };
  }, [navigate, findLocation, setPlace, kitchens]);

  const filters = f ? f.split(",") : [];
  const sickDay = filters.includes("sick");
  useEffect(() => { setSickDay(sickDay); }, [sickDay, setSickDay]);
  const toggle = (id: string) => {
    const next = filters.includes(id) ? filters.filter((x) => x !== id) : [...filters.filter((x) => !(id === "veg" && x === "nonveg") && !(id === "nonveg" && x === "veg")), id];
    navigate({ to: ".", search: (p) => ({ ...p, f: next.length ? next.join(",") : undefined }), replace: true });
  };
  const list = kitchens
    .filter((k) => k.area === area)
    .filter((k) => !filters.includes("veg") || k.is_pure_veg)
    .filter((k) => !filters.includes("nonveg") || !k.is_pure_veg)
    .filter((k) => !filters.includes("top") || Number(k.rating) >= 4)
    .filter((k) => !filters.includes("u150") || k.dishes.some((d) => d.price < 150))
    .map((k) => ({ k, ...matchesKitchen(k, q, vegMode, sickDay) }))
    .filter((x) => x.show);

  return (
    <div>
      <header className="daily-primary sticky top-0 z-30 px-4 pb-4 pt-3 text-primary-foreground shadow-md md:top-20 md:px-6 md:pb-5 md:pt-5 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-extrabold tracking-tight">TiffinBlend</p>
            <LocationPicker
              area={area}
              place={place}
              activeAreas={activeAreas}
              onSelect={(next) => {
                setPlace(next);
                try { localStorage.setItem(AREA_STORAGE_KEY, next.hub); } catch { /* Selection still works without storage. */ }
                navigate({ to: ".", search: (p) => ({ ...p, area: next.hub }), replace: true });
              }}
            />
          </div>
        </div>
        <div className="mt-2">
          <HeaderGreeting />
        </div>
        <div className="mt-3 flex items-start gap-3 md:max-w-3xl md:gap-5">
          <RollingSearch query={q} onOpen={() => setSearchOpen(true)} />
          <label className="flex shrink-0 flex-col items-center gap-1 pt-1 text-[9px] font-extrabold tracking-wide md:pt-2">
            VEG MODE
            <Switch aria-label="Veg Mode" checked={vegMode} onCheckedChange={setVegMode} className="data-[state=checked]:bg-success data-[state=unchecked]:bg-card/50" />
          </label>
        </div>
      </header>
      <FoodSearchOverlay open={searchOpen} onOpenChange={setSearchOpen} query={q} onQueryChange={(value) => navigate({ to: ".", search: (p) => ({ ...p, q: value || undefined }), replace: true })} kitchens={kitchens} area={area} vegMode={vegMode} sickDay={sickDay} />

      {buddyInvite && <div className="mx-4 mt-3 rounded-xl border bg-accent p-3 text-xs"><p className="font-semibold">Gate Buddy invitation received</p><p className="mt-1">Order to the same PG / Tech-Park address and window to qualify. Your address and eligibility are verified at checkout.</p><Link to="/kitchen/$id" params={{ id: buddyInvite.kitchenId }} className="mt-2 inline-block font-bold text-accent-foreground">Browse invited kitchen →</Link></div>}
      {place?.outside && <p role="status" className="mx-4 mt-3 rounded-xl border bg-muted px-3 py-2 text-xs text-muted-foreground">Not yet live in {place.town} — browsing Marathahalli kitchens</p>}
      <div aria-label="Kitchen filters" className="scrollbar-none flex gap-2 overflow-x-auto px-4 py-3 md:px-6 md:py-5 lg:px-8">
        <div className={`flex shrink-0 items-center rounded-full border border-care/30 text-xs font-semibold text-care ${sickDay ? "bg-care/15" : "bg-care/5"}`}>
          <button type="button" aria-pressed={sickDay} onClick={() => toggle("sick")} className="rounded-l-full py-1.5 pl-3 pr-1">🥣 Sick-Day Care</button>
          <Dialog>
            <DialogTrigger asChild><button type="button" aria-label="About Sick-Day Care" className="flex min-h-8 w-8 items-center justify-center rounded-full"><Info className="h-3.5 w-3.5" aria-hidden="true" /></button></DialogTrigger>
            <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
              <DialogTitle>🥣 Sick-Day Care</DialogTitle>
              <DialogDescription className="leading-relaxed">Shows gentle meals (Khichdi, Curd Rice, Idli, Rasam) and auto-instructs the kitchen: Zero spice, soft-cooked, silent gate drop.</DialogDescription>
            </DialogContent>
          </Dialog>
        </div>
        {CHIPS.map((c) => (
          <button
            key={c.id}
            onClick={() => toggle(c.id)}
            aria-pressed={filters.includes(c.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${filters.includes(c.id) ? "border-primary bg-accent text-accent-foreground" : "bg-card"}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {sickDay && <div role="status" className="mx-4 mb-3 rounded-xl bg-care/10 px-3 py-2 text-xs leading-relaxed text-care"><p>Shows gentle meals (Khichdi, Curd Rice, Idli, Rasam) and auto-instructs the kitchen: Zero spice, soft-cooked, silent gate drop.</p><p className="mt-1">Not medical advice. Confirm ingredients and preparation with your kitchen.</p></div>}
      <section className="space-y-4 px-4 md:px-6 lg:px-8">
        <h1 className="text-base font-bold md:text-2xl">{list.length} kitchens in {area}</h1>
        {list.length === 0 && (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No kitchens match here yet. Try another area or clear filters.
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
        {list.map(({ k, matchDishes }) => (
          <Link
            key={k.id}
            to="/kitchen/$id"
            params={{ id: k.id }}
            className="block min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm transition hover:shadow-md active:scale-[0.99]"
          >
            <div className="relative h-40 bg-accent">
              <FoodImage src={k.image_url} alt={`Food from ${k.name}`} className="h-full w-full" />
              <span className={`absolute left-3 top-3 rounded-md px-2 py-0.5 text-[11px] font-bold ${k.is_open ? "bg-success text-primary-foreground" : "bg-foreground/80 text-background"}`}>
                {k.is_open ? "OPEN" : "CLOSED"}
              </span>
              {k.is_pure_veg && (
                <span className="absolute right-3 top-3 flex items-center gap-1 rounded-md bg-card px-2 py-0.5 text-[11px] font-semibold">
                  <VegMark veg /> Pure Veg
                </span>
              )}
            </div>
            <div className="p-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="truncate font-bold">{k.name}</h2>
                <span className="flex shrink-0 items-center gap-0.5 rounded-md bg-success px-1.5 py-0.5 text-xs font-bold text-primary-foreground">
                  {Number(k.rating).toFixed(1)} <Star className="h-3 w-3 fill-current" />
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                <span>{k.cuisine}</span>·<Clock className="h-3 w-3" /> {k.prep_time_mins} mins
              </p>
              {matchDishes.length > 0 && (
                <p className="mt-1 text-xs text-accent-foreground">
                  Has: {matchDishes.map((d) => `${d.name} (${inr(d.price)})`).join(", ")}
                </p>
              )}
            </div>
          </Link>
        ))}
        </div>
      </section>
    </div>
  );
}
