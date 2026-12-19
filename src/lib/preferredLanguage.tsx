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

const TE_EXACT: Record<string, string> = {
  "Home": "హోమ్",
  "Cart": "కార్ట్",
  "Orders": "ఆర్డర్లు",
  "My Orders": "నా ఆర్డర్లు",
  "Account": "ఖాతా",
  "Checkout": "చెకౌట్",
  "Preferred Language": "ఇష్టమైన భాష",
  "Saved Doorsteps": "సేవ్ చేసిన చిరునామాలు",
  "Switch Role": "పాత్ర మార్చండి",
  "Register Your Kitchen": "మీ వంటగదిని నమోదు చేయండి",
  "Kitchen Partner View": "వంటగది భాగస్వామి వీక్షణ",
  "Delivery Partner View": "డెలివరీ భాగస్వామి వీక్షణ",
  "Admin Overview": "అడ్మిన్ అవలోకనం",
  "Log Out": "లాగ్ అవుట్",
  "Delete Account": "ఖాతా తొలగించండి",
  "OPEN": "తెరిచి ఉంది",
  "CLOSED": "మూసివేయబడింది",
  "Pure Veg": "స్వచ్ఛమైన శాకాహారం",
  "Non-Veg": "మాంసాహారం",
  "Sick-Day Care": "అనారోగ్య ప్రత్యేక భోజనం",
  "Top Rated 4.0+": "టాప్ రేటింగ్ 4.0+",
  "Under ₹150": "₹150 లోపు",
  "VEG MODE": "శాకాహార మోడ్",
  "Add": "జోడించు",
  "Add to Cart": "కార్ట్‌కు జోడించు",
  "Proceed to Checkout": "చెకౌట్‌కు వెళ్ళండి",
  "Deliver to Doorstep": "డెలివరీ చిరునామా",
  "Delivery Schedule": "డెలివరీ సమయం",
  "Deliver Now (30–40 mins)": "ఇప్పుడే డెలివరీ (30–40 నిమిషాలు)",
  "Schedule for Later": "తర్వాత సమయానికి షెడ్యూల్ చేయండి",
  "Payment": "చెల్లింపు",
  "Pay via UPI / Card (Razorpay)": "UPI / కార్డ్ ద్వారా చెల్లించండి (Razorpay)",
  "Cash on Delivery (COD)": "క్యాష్ ఆన్ డెలివరీ (COD)",
  "Bill Details": "బిల్లు వివరాలు",
  "Item Total": "వస్తువుల మొత్తం",
  "Coupon Discount": "కూపన్ తగ్గింపు",
  "Delivery Fee": "డెలివరీ ఛార్జీ",
  "Platform Fee": "ప్లాట్‌ఫారమ్ ఛార్జీ",
  "Grand Total": "మొత్తం చెల్లింపు",
  "Your cart is empty.": "మీ కార్ట్ ఖాళీగా ఉంది.",
  "Browse kitchens": "వంటగదులను చూడండి",
  "South Indian": "దక్షిణ భారతీయ",
  "North Indian": "ఉత్తర భారతీయ",
  "Home-style, delivered.": "ఇంటి రుచి, నేరుగా మీ ఇంటికి.",
  "TiffinBlend AI Help & Support": "TiffinBlend AI సహాయం & మద్దతు",
  "Instant answers & WhatsApp support": "తక్షణ సమాధానాలు & WhatsApp మద్దతు",
  "Choose delivery area": "డెలివరీ ప్రాంతాన్ని ఎంచుకోండి",
  "Use Current GPS Location": "ప్రస్తుత GPS స్థానాన్ని ఉపయోగించండి",
  "Search layout or town": "లేఅవుట్ లేదా పట్టణాన్ని వెతకండి",
  "Today": "ఈరోజు",
  "Tomorrow": "రేపు",
};

const TE_TERMS: Array<[RegExp, string]> = [
  [/\bRavi's Kitchen\b/gi, "రవి వంటగది"],
  [/\bKitchen\b/gi, "వంటగది"],
  [/\bkitchens in\b/gi, "వంటగదులు -"],
  [/\bMasala Dosa\b/gi, "మసాలా దోస"],
  [/\bPlain Dosa\b/gi, "ప్లెయిన్ దోస"],
  [/\bOnion Dosa\b/gi, "ఉల్లి దోస"],
  [/\bRava Dosa\b/gi, "రవ్వ దోస"],
  [/\bSet Dosa\b/gi, "సెట్ దోస"],
  [/\bDosa\b/gi, "దోస"],
  [/\bIdli Vada\b/gi, "ఇడ్లీ వడ"],
  [/\bIdli\b/gi, "ఇడ్లీ"],
  [/\bMedu Vada\b/gi, "మెదు వడ"],
  [/\bVada\b/gi, "వడ"],
  [/\bUpma\b/gi, "ఉప్మా"],
  [/\bPongal\b/gi, "పొంగల్"],
  [/\bPoori\b/gi, "పూరీ"],
  [/\bChapati\b/gi, "చపాతీ"],
  [/\bParotta\b/gi, "పరోటా"],
  [/\bSouth Indian Thali\b/gi, "దక్షిణ భారతీయ భోజనం"],
  [/\bMini Meals\b/gi, "మినీ భోజనం"],
  [/\bFull Meals\b/gi, "పూర్తి భోజనం"],
  [/\bMeals\b/gi, "భోజనం"],
  [/\bThali\b/gi, "భోజనం"],
  [/\bCurd Rice\b/gi, "పెరుగు అన్నం"],
  [/\bLemon Rice\b/gi, "నిమ్మకాయ పులిహోర"],
  [/\bPulihora\b/gi, "పులిహోర"],
  [/\bBiryani\b/gi, "బిర్యానీ"],
  [/\bSambar\b/gi, "సాంబార్"],
  [/\bChutney\b/gi, "చట్నీ"],
  [/\bFilter Coffee\b/gi, "ఫిల్టర్ కాఫీ"],
  [/\bTea\b/gi, "టీ"],
  [/\bButtermilk\b/gi, "మజ్జిగ"],
  [/\bPay Securely\b/gi, "సురక్షితంగా చెల్లించండి"],
  [/\bPlace Order\b/gi, "ఆర్డర్ చేయండి"],
  [/\bmins\b/gi, "నిమిషాలు"],
  [/\bMarathahalli\b/gi, "మారతహళ్లి"],
  [/\bWhitefield\b/gi, "వైట్‌ఫీల్డ్"],
  [/\bBengaluru\b/gi, "బెంగళూరు"],
];

const translateCache = new Map<string, string>();
const originalTextMap = new WeakMap<Text, string>();

function translateLocal(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return text;
  if (TE_EXACT[trimmed]) return text.replace(trimmed, TE_EXACT[trimmed]);
  let result = trimmed;
  for (const [pattern, replacement] of TE_TERMS) {
    result = result.replace(pattern, replacement);
  }
  return result !== trimmed ? text.replace(trimmed, result) : text;
}

async function fetchTeluguTranslation(text: string): Promise<string> {
  const trimmed = text.trim();
  if (translateCache.has(trimmed)) return translateCache.get(trimmed)!;
  const gtxUrl = new URL("/translate_a/single", "https://translate." + "googleapis.com".replace(/^https?:\/\//, ""));
  gtxUrl.searchParams.set("client", "gtx");
  gtxUrl.searchParams.set("sl", "en");
  gtxUrl.searchParams.set("tl", "te");
  gtxUrl.searchParams.set("dt", "t");
  gtxUrl.searchParams.set("q", trimmed);
  const res = await fetch(gtxUrl.toString());
  if (!res.ok) return trimmed;
  const data = (await res.json()) as unknown[][][];
  const translated = (data?.[0] ?? []).map((part) => (typeof part?.[0] === "string" ? part[0] : "")).join("").trim();
  if (translated) translateCache.set(trimmed, translated);
  return translated || trimmed;
}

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
    document.documentElement.lang = language;
    const isTelugu = language === "te";
    const pendingNodes = new Set<Text>();
    let flushTimer: number | null = null;

    const processNode = (node: Text) => {
      const parentTag = node.parentElement?.tagName;
      if (!parentTag || parentTag === "SCRIPT" || parentTag === "STYLE" || parentTag === "TEXTAREA" || parentTag === "INPUT") return;
      if (node.parentElement?.closest("[data-no-translate]")) return;

      if (!isTelugu) {
        const orig = originalTextMap.get(node);
        if (orig !== undefined && node.nodeValue !== orig) node.nodeValue = orig;
        return;
      }

      if (!originalTextMap.has(node)) {
        originalTextMap.set(node, node.nodeValue ?? "");
      }
      const source = originalTextMap.get(node) ?? "";
      const trimmed = source.trim();
      if (!trimmed || /^[₹0-9\s.,:+/()-]+$/.test(trimmed)) return;
      if (/[\u0C00-\u0C7F]/.test(trimmed)) return;

      const local = translateLocal(source);
      if (local !== source) {
        if (node.nodeValue !== local) node.nodeValue = local;
        return;
      }

      const cached = translateCache.get(trimmed);
      if (cached) {
        const updated = source.replace(trimmed, cached);
        if (node.nodeValue !== updated) node.nodeValue = updated;
        return;
      }

      if (trimmed.length >= 2 && trimmed.length <= 160) {
        pendingNodes.add(node);
        if (flushTimer === null) {
          flushTimer = window.setTimeout(() => {
            flushTimer = null;
            const batch = Array.from(pendingNodes);
            pendingNodes.clear();
            for (const textNode of batch) {
              const orig = originalTextMap.get(textNode) ?? "";
              const clean = orig.trim();
              if (!clean) continue;
              void fetchTeluguTranslation(clean).then((translated) => {
                if (document.documentElement.lang === "te" && textNode.isConnected) {
                  textNode.nodeValue = orig.replace(clean, translated);
                }
              }).catch(() => {});
            }
          }, 120);
        }
      }
    };

    const walk = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let current = walker.nextNode();
      while (current) {
        processNode(current as Text);
        current = walker.nextNode();
      }
    };

    walk(document.body);
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "characterData" && mutation.target.nodeType === Node.TEXT_NODE) {
          processNode(mutation.target as Text);
        }
        for (const added of mutation.addedNodes) {
          if (added.nodeType === Node.TEXT_NODE) processNode(added as Text);
          else if (added.nodeType === Node.ELEMENT_NODE) walk(added);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (flushTimer !== null) window.clearTimeout(flushTimer);
    };
  }, [language]);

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

  return (
    <LanguageContext.Provider value={{ language, openPicker: () => { setError(""); setOpen(true); } }}>
      {children}
      <Dialog open={open && !!user} onOpenChange={value => { if (!saving) setOpen(value); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
          <DialogTitle>Choose your preferred language</DialogTitle>
          <DialogDescription>Feel at home with meal greetings and alerts in your language. You can change this anytime in Account.</DialogDescription>
          <div className="grid gap-2" aria-label="Preferred language choices">
            {LANGUAGES.map(option => (
              <Button type="button" key={option.code} variant="outline" disabled={saving} onClick={() => void save(option.code)} className="h-auto min-h-12 justify-between py-3">
                <span lang={option.code}>{option.label}</span>{language === option.code && <span aria-hidden="true" className="text-primary">✓</span>}
              </Button>
            ))}
          </div>
          {saving && <p role="status" className="text-sm text-muted-foreground">Saving your language…</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <p className="text-xs text-muted-foreground">After you choose, your browser may ask to allow meal alerts. Reminders need an open TiffinBlend tab; closed or suspended apps cannot schedule them.</p>
        </DialogContent>
      </Dialog>
    </LanguageContext.Provider>
  );
}
