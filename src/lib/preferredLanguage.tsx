import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useUser } from "./auth";
import { supabase } from "@/integrations/supabase/client";
import { firstName } from "./greetings";
import { LANGUAGES, mealAlertCopy, parseLanguage, type MealLanguage } from "./mealLanguages";
import { prepareNotificationWorker, requestMealPermission, sendMealNudge, sendWelcomeNotification } from "./deviceNotifications";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const LanguageContext = createContext<{
  language: MealLanguage;
  openPicker: () => void;
}>({ language: "en", openPicker: () => {} });

export const usePreferredLanguage = () => useContext(LanguageContext);

export function PreferredLanguageProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useUser();
  const [language, setLanguage] = useState<MealLanguage>("en");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const identity = useRef<string | null>(null);
  const choosing = useRef(false);
  const metadataLanguage = parseLanguage(user?.user_metadata["preferredLanguage"]);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      identity.current = null;
      setLanguage("en"); setOpen(false);
      return;
    }
    if (identity.current === user.id) {
      if (metadataLanguage) setLanguage(metadataLanguage);
      return;
    }
    identity.current = user.id;
    setError("");
    void prepareNotificationWorker();
    // Read older browser preferences, but persist new choices with the account.
    let legacy: MealLanguage | null = null;
    try { legacy = parseLanguage(localStorage.getItem(`preferredLanguage:${user.id}`) ?? localStorage.getItem("preferredLanguage")); } catch { /* Storage can be blocked. */ }
    const selected = metadataLanguage ?? legacy;
    setLanguage(selected ?? "en"); setOpen(!selected);
    if (!metadataLanguage && legacy) {
      void supabase.auth.updateUser({ data: { preferredLanguage: legacy } }).then(({ error: syncError }) => {
        if (syncError && identity.current === user.id) { setError("Please save your language to keep it with your account."); setOpen(true); }
      }).catch(() => {
        if (identity.current === user.id) { setError("Please save your language to keep it with your account."); setOpen(true); }
      });
    }
  }, [user, ready, metadataLanguage]);

  const save = async (selected: MealLanguage) => {
    if (!user || saving) return;
    const userId = user.id;
    choosing.current = true;
    const permission = requestMealPermission();
    setSaving(true); setError("");
    try {
      const { error: saveError } = await supabase.auth.updateUser({ data: { preferredLanguage: selected } });
      if (identity.current !== userId) return;
      if (saveError) { setError("Couldn't save your language. Please try again."); return; }
      setLanguage(selected); setOpen(false);
      const result = await permission;
      if (identity.current !== userId) return;
      const copy = mealAlertCopy[selected];
      if (result !== "granted") { toast(result === "unsupported" ? copy.unsupported : copy.off); return; }
      const shown = await sendWelcomeNotification(firstName(user.user_metadata["full_name"] as string | undefined), selected, () => identity.current === userId);
      if (identity.current === userId) toast(shown ? copy.enabled : copy.failed);
    } catch {
      if (identity.current === userId) setError("Couldn't save your language. Please try again.");
    } finally { choosing.current = false; setSaving(false); }
  };

  useEffect(() => {
    if (!user || !metadataLanguage) return;
    let active = true;
    const userId = user.id;
    const check = () => {
      if (choosing.current) return;
      const name = firstName(user.user_metadata["full_name"] as string | undefined);
      void sendMealNudge(new Date(), name, language, () => active && identity.current === userId && !choosing.current).catch(() => {});
    };
    check();
    const timer = window.setInterval(check, 30000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", check); document.removeEventListener("visibilitychange", check); };
  }, [user?.id, user?.user_metadata["full_name"], metadataLanguage, language]);

  return <LanguageContext.Provider value={{ language, openPicker: () => { setError(""); setOpen(true); } }}>
    {children}
    <Dialog open={open && !!user} onOpenChange={value => { if (!saving) setOpen(value); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
        <DialogTitle>Choose your preferred language</DialogTitle>
        <DialogDescription>Feel at home with meal greetings and alerts in your language. You can change this anytime in Account.</DialogDescription>
        <div className="grid gap-2" aria-label="Preferred language choices">
          {LANGUAGES.map(option => <Button type="button" key={option.code} variant="outline" disabled={saving} onClick={() => void save(option.code)} className="h-auto min-h-12 justify-between py-3">
            <span lang={option.code}>{option.label}</span>{language === option.code && <span aria-hidden="true" className="text-primary">✓</span>}
          </Button>)}
        </div>
        {saving && <p role="status" className="text-sm text-muted-foreground">Saving your language…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <p className="text-xs text-muted-foreground">After you choose, your browser may ask to allow meal alerts. Reminders need an open TiffinBlend tab; closed or suspended apps cannot schedule them.</p>
      </DialogContent>
    </Dialog>
  </LanguageContext.Provider>;
}