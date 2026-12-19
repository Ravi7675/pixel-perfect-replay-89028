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

const EXACT_TRANSLATIONS: Partial<Record<MealLanguage, Record<string, string>>> = {
  te: {
    "Home": "హోమ్",
    "Cart": "కార్ట్",
    "Orders": "ఆర్డర్లు",
    "My Orders": "నా ఆర్డర్లు",
    "Account": "ఖాతా",
    "Checkout": "చెకౌట్",
    "Preferred Language": "ఇష్టమైన భాష",
    "Saved Doorsteps": "సేవ్ చేసిన చిరునామాలు",
    "Switch Role": "పాత్ర మార్చండి",
    "Log Out": "లాగ్ అవుట్",
    "Delete Account": "ఖాతా తొలగించండి",
    "OPEN": "తెరిచి ఉంది",
    "CLOSED": "మూసివేయబడింది",
    "Pure Veg": "స్వచ్ఛమైన శాకాహారం",
    "Non-Veg": "మాంసాహారం",
    "VEG MODE": "శాకాహార మోడ్",
    "Add": "జోడించు",
    "Add to Cart": "కార్ట్‌కు జోడించు",
    "Proceed to Checkout": "చెకౌట్‌కు వెళ్ళండి",
    "Bill Details": "బిల్లు వివరాలు",
    "Grand Total": "మొత్తం చెల్లింపు",
    "South Indian": "దక్షిణ భారతీయ",
    "North Indian": "ఉత్తర భారతీయ",
  },
  kn: {
    "Home": "ಮುಖಪುಟ",
    "Cart": "ಕಾರ್ಟ್",
    "Orders": "ಆರ್ಡರ್‌ಗಳು",
    "My Orders": "ನನ್ನ ಆರ್ಡರ್‌ಗಳು",
    "Account": "ಖಾತೆ",
    "Checkout": "ಚೆಕ್‌ಔಟ್",
    "Preferred Language": "ಆದ್ಯತೆಯ ಭಾಷೆ",
    "Saved Doorsteps": "ಉಳಿಸಿದ ವಿಳಾಸಗಳು",
    "Switch Role": "ಪಾತ್ರ ಬದಲಾಯಿಸಿ",
    "Log Out": "ಲಾಗ್ ಔಟ್",
    "Delete Account": "ಖಾತೆ ಅಳಿಸಿ",
    "OPEN": "ತೆರೆದಿದೆ",
    "CLOSED": "ಮುಚ್ಚಲಾಗಿದೆ",
    "Pure Veg": "ಶುದ್ಧ ಸಸ್ಯಾಹಾರಿ",
    "Non-Veg": "ಮಾಂಸಾಹಾರಿ",
    "VEG MODE": "ಸಸ್ಯಾಹಾರಿ ಮೋಡ್",
    "Add": "ಸೇರಿಸಿ",
    "Add to Cart": "ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ",
    "Proceed to Checkout": "ಚೆಕ್‌ಔಟ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ",
    "Bill Details": "ಬಿಲ್ ವಿವರಗಳು",
    "Grand Total": "ಒಟ್ಟು ಮೊತ್ತ",
    "South Indian": "ದಕ್ಷಿಣ ಭಾರತೀಯ",
    "North Indian": "ಉತ್ತರ ಭಾರತೀಯ",
  },
  hi: {
    "Home": "होम",
    "Cart": "कार्ट",
    "Orders": "ऑर्डर",
    "My Orders": "मेरे ऑर्डर",
    "Account": "खाता",
    "Checkout": "चेकआउट",
    "Preferred Language": "पसंदीदा भाषा",
    "Saved Doorsteps": "सहेजे गए पते",
    "Switch Role": "भूमिका बदलें",
    "Log Out": "लॉग आउट",
    "Delete Account": "खाता हटाएं",
    "OPEN": "खुला है",
    "CLOSED": "बंद है",
    "Pure Veg": "शुद्ध शाकाहारी",
    "Non-Veg": "मांसाहारी",
    "VEG MODE": "शाकाहारी मोड",
    "Add": "जोड़ें",
    "Add to Cart": "कार्ट में जोड़ें",
    "Proceed to Checkout": "चेकआउट पर जाएं",
    "Bill Details": "बिल विवरण",
    "Grand Total": "कुल राशि",
    "South Indian": "दक्षिण भारतीय",
    "North Indian": "उत्तर भारतीय",
  },
  ta: {
    "Home": "முகப்பு",
    "Cart": "கார்ட்",
    "Orders": "ஆர்டர்கள்",
    "My Orders": "என் ஆர்டர்கள்",
    "Account": "கணக்கு",
    "Checkout": "செக்அவுட்",
    "Preferred Language": "விருப்பமான மொழி",
    "Saved Doorsteps": "சேமித்த முகவரிகள்",
    "Log Out": "வெளியேறு",
    "Delete Account": "கணக்கை நீக்கு",
    "OPEN": "திறந்துள்ளது",
    "CLOSED": "மூடப்பட்டுள்ளது",
    "Pure Veg": "சுத்த சைவம்",
    "Non-Veg": "அசைவம்",
    "Add": "சேர்",
    "Add to Cart": "கார்ட்டில் சேர்",
    "Bill Details": "பில் விவரங்கள்",
    "Grand Total": "மொத்த தொகை",
  },
};

const translateCaches = new Map<MealLanguage, Map<string, string>>();
const originalTextMap = new WeakMap<Text, string>();

function getCache(lang: MealLanguage): Map<string, string> {
  let cache = translateCaches.get(lang);
  if (!cache) {
    cache = new Map<string, string>();
    translateCaches.set(lang, cache);
  }
  return cache;
}

async function fetchTranslation(text: string, targetLang: MealLanguage): Promise<string> {
  const trimmed = text.trim();
  const cache = getCache(targetLang);
  if (cache.has(trimmed)) return cache.get(trimmed)!;
  const gtxUrl = new URL("/translate_a/single", "https://translate." + "googleapis.com".replace(/^https?:\/\//, ""));
  gtxUrl.searchParams.set("client", "gtx");
  gtxUrl.searchParams.set("sl", "en");
  gtxUrl.searchParams.set("tl", targetLang);
  gtxUrl.searchParams.set("dt", "t");
  gtxUrl.searchParams.set("q", trimmed);
  const res = await fetch(gtxUrl.toString());
  if (!res.ok) return trimmed;
  const data = (await res.json()) as unknown[][][];
  const translated = (data?.[0] ?? []).map((part) => (typeof part?.[0] === "string" ? part[0] : "")).join("").trim();
  if (translated) cache.set(trimmed, translated);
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
    const isEnglish = language === "en";
    const pendingNodes = new Set<Text>();
    let flushTimer: number | null = null;
    const exactDict = EXACT_TRANSLATIONS[language] ?? {};
    const cache = getCache(language);

    const processNode = (node: Text) => {
      const parentTag = node.parentElement?.tagName;
      if (!parentTag || parentTag === "SCRIPT" || parentTag === "STYLE" || parentTag === "TEXTAREA" || parentTag === "INPUT") return;
      if (node.parentElement?.closest("[data-no-translate]")) return;

      if (isEnglish) {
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
      if (/[\u0900-\u0D7F]/.test(trimmed)) return;

      if (exactDict[trimmed]) {
        const updated = source.replace(trimmed, exactDict[trimmed]);
        if (node.nodeValue !== updated) node.nodeValue = updated;
        return;
      }

      const cached = cache.get(trimmed);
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
              void fetchTranslation(clean, language).then((translated) => {
                if (document.documentElement.lang === language && textNode.isConnected) {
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
          <div className="grid gap-2" data-no-translate="true" aria-label="Preferred language choices">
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

