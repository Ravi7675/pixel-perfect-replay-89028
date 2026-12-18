import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { ROLLING_SEARCHES } from "@/lib/foodSearch";

export function RollingSearch({ query, onOpen }: { query: string; onOpen: () => void }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => { setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    if (!playing || query || focused) return;
    const id = setInterval(() => { if (!document.hidden) setIndex((i) => (i + 1) % ROLLING_SEARCHES.length); }, 2500);
    return () => clearInterval(id);
  }, [playing, query, focused]);
  return <div className="flex min-w-0 flex-1 flex-col gap-1">
    <button type="button" aria-label="Search dish or restaurant" onClick={onOpen} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} className="flex min-w-0 w-full items-center gap-2 overflow-hidden rounded-xl bg-card px-4 py-3 text-left text-xs text-foreground shadow-sm sm:text-sm md:py-4">
      <Search className="pointer-events-none h-4 w-4 shrink-0 text-muted-foreground" />
      <span key={query || focused ? "static" : index} className={`pointer-events-none truncate text-gray-500 ${!query && !focused && playing ? "rolling-prompt" : ""}`}>
        {query || (focused ? "Search dish or restaurant..." : `Search '${ROLLING_SEARCHES[index] ?? "Paneer"}'...`)}
      </span>
    </button>
    {!query && <button type="button" aria-label={playing ? "Pause search suggestions" : "Play search suggestions"} onClick={() => setPlaying(!playing)} className="self-end rounded px-1 py-1 text-[10px] font-medium text-primary-foreground underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-current">{playing ? "Pause suggestions" : "Play suggestions"}</button>}
  </div>;
}