import { useEffect, useState } from "react";
import { Pause, Play, Search } from "lucide-react";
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
  return <div className="flex min-w-0 flex-1 items-center rounded-xl bg-card text-foreground shadow-sm">
    <button type="button" aria-label="Search dish or restaurant" onClick={onOpen} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden px-3 py-3 text-left text-xs sm:text-sm">
      <Search className="pointer-events-none h-4 w-4 shrink-0 text-muted-foreground" />
      <span key={query || focused ? "static" : index} className={`pointer-events-none truncate text-muted-foreground ${!query && !focused && playing ? "rolling-prompt" : ""}`}>
        {query || (focused ? "Search dish or restaurant..." : `Search '${ROLLING_SEARCHES[index] ?? "Paneer"}'...`)}
      </span>
    </button>
    {!query && <button type="button" aria-label={playing ? "Pause search suggestions" : "Play search suggestions"} onClick={() => setPlaying(!playing)} className="shrink-0 p-2 text-muted-foreground">{playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}</button>}
  </div>;
}