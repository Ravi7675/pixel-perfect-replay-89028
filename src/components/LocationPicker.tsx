import { useState } from "react";
import { ChevronDown, LocateFixed, MapPin } from "lucide-react";
import { AREAS } from "@/lib/constants";
import { areaFromCoordinates, DEFAULT_AREA } from "@/lib/customerLocation";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";

export function LocationPicker({ area, onSelect }: { area: string; onSelect: (area: string) => void }) {
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const choose = (next: string) => {
    onSelect(next);
    setOpen(false);
  };
  const useGps = () => {
    if (!navigator.geolocation) return choose(DEFAULT_AREA);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        choose(areaFromCoordinates(coords.latitude, coords.longitude));
      },
      () => {
        setLocating(false);
        choose(DEFAULT_AREA);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <button type="button" aria-label={`Delivery area: ${area}, Bengaluru`} className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-sm font-semibold">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{area}, Bengaluru</span>
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </DrawerTrigger>
      <DrawerContent className="mx-auto max-w-md">
        <DrawerHeader className="text-left">
          <DrawerTitle>Choose delivery area</DrawerTitle>
          <DrawerDescription>We deliver across these Bengaluru neighbourhoods.</DrawerDescription>
        </DrawerHeader>
        <div className="space-y-4 px-4 pb-6">
          <button type="button" onClick={useGps} disabled={locating} className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary px-4 py-3 text-sm font-bold text-primary disabled:opacity-60">
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            {locating ? "Finding your location…" : "Use Current GPS Location"}
          </button>
          <div className="flex flex-wrap gap-2">
            {AREAS.map((a) => (
              <button key={a} type="button" onClick={() => choose(a)} aria-pressed={a === area}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${a === area ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground"}`}>
                {a}
              </button>
            ))}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
