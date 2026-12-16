import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, LocateFixed, MapPin, Search } from "lucide-react";
import { AREAS } from "@/lib/constants";
import { DEFAULT_AREA, locationLabel, manualPlace, placeFromGeocode, type CustomerPlace } from "@/lib/customerLocation";
import { lookupLocation } from "@/lib/geocoding.functions";
import type { MapResult } from "@/lib/geocoding";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";

export function LocationPicker({ area, place, activeAreas, onSelect }: { area: string; place: CustomerPlace | null; activeAreas: readonly string[]; onSelect: (place: CustomerPlace) => void }) {
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<MapResult[]>([]);
  const lookup = useServerFn(lookupLocation);
  const { mutateAsync, isPending } = useMutation({ mutationFn: lookup });
  const label = place ? locationLabel(place) : `${area}, Bengaluru`;
  const choose = (next: CustomerPlace) => {
    onSelect(next); setOpen(false); setError(""); setResults([]); setQuery("");
  };
  const useGps = () => {
    setError("");
    if (!navigator.geolocation) { choose(manualPlace(DEFAULT_AREA, "Bengaluru")); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const result = await mutateAsync({ data: { mode: "reverse", latitude: coords.latitude, longitude: coords.longitude } });
          if (result.error) { setError(result.error); return; }
          const found = result.results[0];
          if (!found) { setError("No location found. Please select an area."); return; }
          choose(placeFromGeocode(found.address, coords.latitude, coords.longitude, activeAreas));
        } catch { setError("Could not look up your location. Please try again."); }
        finally { setLocating(false); }
      },
      () => { setLocating(false); choose(manualPlace(DEFAULT_AREA, "Bengaluru")); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };
  const search = async (event: React.FormEvent) => {
    event.preventDefault(); setResults([]); setError("");
    try {
      const result = await mutateAsync({ data: { mode: "search", query: query.trim() } });
      if (result.error) setError(result.error);
      else if (!result.results.length) setError("No matching layout or town found. Try adding a city name.");
      else setResults(result.results);
    } catch { setError("Could not search right now. Please try again."); }
  };
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <button type="button" aria-label={`Delivery area: ${label}`} className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-sm font-semibold">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{label}</span>
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </DrawerTrigger>
      <DrawerContent className="mx-auto max-h-[85dvh] max-w-md">
        <DrawerHeader className="text-left">
          <DrawerTitle>Choose delivery area</DrawerTitle>
          <DrawerDescription>Find your layout or town, or choose a Bengaluru area.</DrawerDescription>
        </DrawerHeader>
        <div className="space-y-4 overflow-y-auto px-4 pb-6">
          <button type="button" onClick={useGps} disabled={locating || isPending} className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary px-4 py-3 text-sm font-bold text-primary disabled:opacity-60">
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            {locating ? "Finding your location…" : "Use Current GPS Location"}
          </button>
          <form onSubmit={search} className="space-y-2">
            <label htmlFor="location-search" className="text-sm font-semibold">Search layout or town</label>
            <div className="flex items-center gap-2">
              <input id="location-search" value={query} onChange={(event) => { setQuery(event.target.value); setResults([]); setError(""); }} placeholder="e.g. AECS Layout, Bengaluru" minLength={3} maxLength={120} required className="h-11 min-w-0 flex-1 rounded-xl border bg-card px-3 text-sm" />
              <button type="submit" aria-label="Search location" disabled={locating || isPending || query.trim().length < 3} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50"><Search className="h-5 w-5" aria-hidden="true" /></button>
            </div>
            <p className="text-xs text-muted-foreground">Search sends your layout/town to OpenStreetMap. Do not enter a flat number or private address.</p>
          </form>
          {isPending && <p role="status" className="text-sm text-muted-foreground">Looking up location…</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="space-y-2">
            {results.map((result, index) => <button key={`${result.lat}-${result.lon}-${index}`} type="button" onClick={() => choose(placeFromGeocode(result.address, result.lat, result.lon, activeAreas))} className="block w-full rounded-xl border bg-card p-3 text-left text-sm">{result.display_name}</button>)}
          </div>
          <div className="flex flex-wrap gap-2">
            {AREAS.map((a) => (
              <button key={a} type="button" onClick={() => choose(manualPlace(a, "Bengaluru"))} aria-pressed={a === (place?.locality ?? area)}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${a === (place?.locality ?? area) ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground"}`}>
                {a}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap contributors</a></p>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
