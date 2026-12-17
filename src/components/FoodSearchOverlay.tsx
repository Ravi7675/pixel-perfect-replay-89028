import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Mic, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cravingIntent, matchesKitchen, rememberSearch, type SearchDish } from "@/lib/foodSearch";
import { FoodImage } from "@/components/FoodImage";
import { inr } from "@/lib/pricing";
import paneer from "@/assets/food/search-paneer.asset.json";
import pizza from "@/assets/food/search-pizza.asset.json";
import burger from "@/assets/food/search-burger.asset.json";
import parotta from "@/assets/food/search-parotta.asset.json";
import khichdi from "@/assets/food/search-khichdi.asset.json";
import biryani from "@/assets/food/d-chicken-biryani.asset.json";
import south from "@/assets/food/d-south-meals.asset.json";
import thali from "@/assets/food/d-gujarati-thali.asset.json";
import idli from "@/assets/food/d-idli-vada.asset.json";

const CATEGORIES = [
  { name: "Under ₹250", image: idli.url }, { name: "Biryani", image: biryani.url },
  { name: "Paneer", image: paneer.url }, { name: "Pizza", image: pizza.url },
  { name: "Burger", image: burger.url }, { name: "South Indian Meals", image: south.url },
  { name: "North Indian Thali", image: thali.url }, { name: "Parotta", image: parotta.url },
  { name: "Khichdi", image: khichdi.url },
];
const RECENT_KEY = "tiffinblend-recent-searches";
interface Recognition {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((event: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
  start: () => void; abort: () => void;
}
type Kitchen = { id: string; name: string; cuisine: string; area: string; image_url: string | null; dishes: (SearchDish & { id: string; image_url: string | null })[] };

export function FoodSearchOverlay({ open, onOpenChange, query, onQueryChange, kitchens, area, vegMode }: {
  open: boolean; onOpenChange: (open: boolean) => void; query: string; onQueryChange: (query: string) => void;
  kitchens: Kitchen[]; area: string; vegMode: boolean;
}) {
  const [recent, setRecent] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const queryRef = useRef(query);
  queryRef.current = query;
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
      if (Array.isArray(saved)) setRecent(saved.filter((item): item is string => typeof item === "string").slice(0, 8));
    } catch { /* Invalid storage should not block search. */ }
  }, []);
  useEffect(() => { if (!open) { recognition.current?.abort(); setListening(false); } }, [open]);
  useEffect(() => () => { recognition.current?.abort(); }, []);
  const save = (term: string) => {
    const next = rememberSearch(recent, term);
    setRecent(next);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* Search works without storage. */ }
  };
  const choose = (term: string) => { onQueryChange(term); save(term); };
  const voice = () => {
    if (listening) { recognition.current?.abort(); return; }
    const browser = window as typeof window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Speech) { toast.info("Voice search isn’t supported in this browser. Please type your search."); return; }
    const speech = new Speech();
    speech.lang = "en-IN";
    speech.interimResults = false;
    speech.continuous = false;
    speech.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript.trim();
      if (transcript) choose(transcript);
    };
    speech.onerror = () => { setListening(false); toast.info("Voice search could not hear you. Check microphone permission or type instead."); };
    speech.onend = () => { setListening(false); recognition.current = null; };
    recognition.current = speech;
    try { speech.start(); setListening(true); } catch { recognition.current = null; toast.info("Could not start voice search. Please type instead."); }
  };
  const matches = kitchens.filter((k) => k.area === area).map((k) => ({ k, ...matchesKitchen(k, query, vegMode) })).filter((r) => r.show);
  const smart = cravingIntent(query).smart;
  return <Dialog.Root open={open} onOpenChange={(value) => { if (!value) save(queryRef.current); onOpenChange(value); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/30" />
      <Dialog.Content className="fixed inset-y-0 left-1/2 z-50 flex w-full max-w-md -translate-x-1/2 flex-col bg-background shadow-xl outline-hidden">
        <Dialog.Title className="sr-only">Find your next meal</Dialog.Title>
        <Dialog.Description className="sr-only">Search restaurants and dishes in {area}. Choose a food category or describe your craving.</Dialog.Description>
        <div className="flex shrink-0 items-center gap-2 border-b bg-card px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <Dialog.Close asChild><button type="button" aria-label="Back to home" className="rounded-full p-2"><ArrowLeft className="h-5 w-5" /></button></Dialog.Close>
          <form className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border bg-background px-3 py-2.5" onSubmit={(e) => { e.preventDefault(); save(query); }}>
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input aria-label="Restaurant name or a dish" placeholder="Restaurant name or a dish..." value={query} onChange={(e) => onQueryChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-hidden" />
          </form>
          <button type="button" aria-label={listening ? "Stop voice search" : "Start voice search"} onClick={voice} className={`shrink-0 rounded-full p-2.5 ${listening ? "bg-destructive/10 text-destructive" : "bg-accent text-accent-foreground"}`}><Mic className="h-5 w-5" /></button>
        </div>
        <div className="flex flex-1 flex-col overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {listening && <p role="status" className="mt-3 text-sm text-accent-foreground">Listening… tell us what you’re craving.</p>}
          <section className="py-5">
            <div className="flex items-center justify-between gap-2"><h2 className="text-[11px] font-bold tracking-widest text-muted-foreground">YOUR RECENT SEARCHES</h2><button type="button" onClick={() => { setRecent([]); try { localStorage.removeItem(RECENT_KEY); } catch { /* Storage unavailable. */ } }} className="text-xs font-bold text-destructive">Clear</button></div>
            <div className="mt-3 flex flex-wrap gap-2">{recent.map((term) => <button type="button" key={term} onClick={() => choose(term)} className="max-w-full truncate rounded-full border bg-card px-3 py-1.5 text-xs font-medium">{term}</button>)}{recent.length === 0 && <p className="text-xs text-muted-foreground">Your next craving starts here.</p>}</div>
          </section>
          <section>
            <h2 className="text-[11px] font-bold tracking-widest text-muted-foreground">WHAT’S ON YOUR MIND?</h2>
            <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-4">{CATEGORIES.map((c) => <button type="button" key={c.name} aria-label={c.name} onClick={() => choose(c.name)} aria-pressed={query === c.name} className="min-w-0 text-center"><FoodImage src={c.image} alt={c.name} className="mx-auto aspect-square w-full rounded-2xl border object-cover" /><span className={`mt-2 block text-[11px] font-semibold leading-snug ${query === c.name ? "text-accent-foreground" : "text-foreground"}`}>{c.name}</span></button>)}</div>
          </section>
          {query.trim() && <section className="order-first mt-4 border-b pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-bold">{matches.length} matching kitchens</h2>{smart && <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-1 text-[11px] font-semibold text-accent-foreground"><Sparkles className="h-3 w-3" />Matched your craving ✨</span>}</div>
            {smart && <p className="mt-2 text-xs text-muted-foreground">Based on dish names, descriptions and prices; not medical or dietary advice. Confirm spice preferences with the kitchen.</p>}
            {vegMode && <p className="mt-2 text-xs font-semibold text-success">Veg Mode is on — vegetarian dishes only.</p>}
            {matches.length === 0 && <p role="status" className="py-6 text-center text-sm text-muted-foreground">No matching dishes nearby. Try another craving or area.</p>}
            {matches.map(({ k, matchDishes }) => <Link key={k.id} to="/kitchen/$id" params={{ id: k.id }} onClick={() => { save(query); onOpenChange(false); }} className="mt-3 flex items-start gap-3 rounded-xl border bg-card p-3">
              <FoodImage src={matchDishes[0]?.image_url ?? k.image_url} alt={k.name} className="h-16 w-16 shrink-0 rounded-lg" />
              <div className="min-w-0"><h3 className="text-sm font-bold">{k.name}</h3><p className="mt-1 text-xs text-muted-foreground">{k.cuisine}</p>{matchDishes.map((d) => <p key={d.id} className="mt-1 text-xs">{d.name} · {inr(d.price)}</p>)}</div>
            </Link>)}
          </section>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}