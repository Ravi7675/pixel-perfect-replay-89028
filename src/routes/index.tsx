import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { lookupLocation } from "@/lib/geocoding.functions";
import { useCustomerPlace } from "@/lib/customerPlace";
import { z } from "zod";
import { Search, Star, Clock } from "lucide-react";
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
  const toggle = (id: string) => {
    const next = filters.includes(id) ? filters.filter((x) => x !== id) : [...filters.filter((x) => !(id === "veg" && x === "nonveg") && !(id === "nonveg" && x === "veg")), id];
    navigate({ to: ".", search: (p) => ({ ...p, f: next.length ? next.join(",") : undefined }), replace: true });
  };
  const term = q.trim().toLowerCase();

  const list = kitchens
    .filter((k) => k.area === area)
    .filter((k) => !filters.includes("veg") || k.is_pure_veg)
    .filter((k) => !filters.includes("nonveg") || !k.is_pure_veg)
    .filter((k) => !filters.includes("top") || Number(k.rating) >= 4)
    .filter((k) => !filters.includes("u150") || k.dishes.some((d) => d.price < 150))
    .map((k) => {
      const matchDishes = term ? k.dishes.filter((d) => d.name.toLowerCase().includes(term)) : [];
      const matchKitchen = !term || k.name.toLowerCase().includes(term) || k.cuisine.toLowerCase().includes(term);
      return { k, matchDishes, show: matchKitchen || matchDishes.length > 0 };
    })
    .filter((x) => x.show);

  return (
    <div>
      <header className="daily-primary sticky top-0 z-30 px-4 pb-4 pt-3 text-primary-foreground shadow-md">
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
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-card px-3 py-2.5 text-foreground">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => navigate({ to: ".", search: (p) => ({ ...p, q: e.target.value || undefined }), replace: true })}
            placeholder="Search kitchens or dishes"
            aria-label="Search kitchens or dishes"
            className="w-full bg-transparent text-sm outline-hidden"
          />
        </div>
      </header>

      {place?.outside && <p role="status" className="mx-4 mt-3 rounded-xl border bg-muted px-3 py-2 text-xs text-muted-foreground">Not yet live in {place.town} — browsing Marathahalli kitchens</p>}
      <div className="flex gap-2 overflow-x-auto px-4 py-3">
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

      <section className="space-y-3 px-4">
        <h1 className="text-base font-bold">{list.length} kitchens in {area}</h1>
        {list.length === 0 && (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No kitchens match here yet. Try another area or clear filters.
          </div>
        )}
        {list.map(({ k, matchDishes }) => (
          <Link
            key={k.id}
            to="/kitchen/$id"
            params={{ id: k.id }}
            className="block overflow-hidden rounded-2xl border bg-card shadow-sm transition active:scale-[0.99]"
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
      </section>
    </div>
  );
}
