import { useEffect, useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { toast } from "sonner";
import { useTiffinStreak } from "@/lib/useTiffinStreak";
import { useUser } from "@/lib/auth";
import { firstName, greetingsFor } from "@/lib/greetings";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function HeaderGreeting() {
  const { user } = useUser();
  const streak = useTiffinStreak(user?.id);
  const name = firstName(user?.user_metadata?.["full_name"] as string | undefined);
  const [now, setNow] = useState<Date | null>(null);
  const [index, setIndex] = useState(0);
  const [granted, setGranted] = useState(false);
  const [streakInfoOpen, setStreakInfoOpen] = useState(false);

  useEffect(() => {
    setNow(new Date());
    if ("Notification" in window) setGranted(Notification.permission === "granted");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setInterval(() => {
      setNow(new Date());
      if (!reduce && document.visibilityState === "visible") setIndex((i) => i + 1);
    }, 6000);
    return () => window.clearInterval(id);
  }, []);

  const lines = greetingsFor(now ?? new Date(2026, 0, 1, 2), name);
  const text = now ? lines[index % lines.length] : `Hi ${name}!`;

  const enable = async () => {
    if (!("Notification" in window)) {
      toast.error("Notifications aren't supported in this browser");
      return;
    }
    const result = await Notification.requestPermission();
    if (result !== "granted") {
      toast("Meal alerts are off — you can enable them in browser settings");
      return;
    }
    setGranted(true);
    new Notification("Welcome to TiffinBlend 🍛", {
      body: `${name}, we'll nudge you when fresh home-style meals are ready nearby.`,
      icon: "/favicon.svg",
    });
    toast.success("Meal alerts turned on");
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <p key={text} aria-live="polite" className="min-w-0 animate-in fade-in text-sm font-semibold leading-snug duration-500">
        {text}
      </p>
      <div className="flex shrink-0 items-center gap-1.5">
      <button type="button" onClick={() => setStreakInfoOpen(true)} aria-haspopup="dialog" aria-expanded={streakInfoOpen} aria-label={`${streak.data ?? 0} of 5 tiffin streak`} className="whitespace-nowrap rounded-full bg-white/20 px-2 py-1.5 text-[10px] font-bold">🔥 {streak.data ?? 0}/5 Streak</button>
      <Dialog open={streakInfoOpen} onOpenChange={setStreakInfoOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl text-foreground">
          <DialogTitle>🔥 Tiffin Streak</DialogTitle>
          <DialogDescription className="leading-relaxed">🔥 Tiffin Streak: Order 5 weekdays in a row (Mon–Fri) to unlock a FREE Friday Sweet or Buttermilk automatically—no promo code needed.</DialogDescription>
        </DialogContent>
      </Dialog>
      <button type="button" onClick={enable} aria-label={granted ? "Meal alerts on — send a test alert" : "Turn on meal alerts"}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20">
        {granted ? <BellRing className="h-5 w-5" aria-hidden="true" /> : <Bell className="h-5 w-5" aria-hidden="true" />}
      </button>
      </div>
    </div>
  );
}
