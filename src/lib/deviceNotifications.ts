import { greetingsFor } from "./greetings";
import { mealAlertCopy, mealPeriod, type MealLanguage } from "./mealLanguages";

export function canRegisterNotificationWorker(hostname: string, protocol: string, framed: boolean, production: boolean): boolean {
  const host = hostname.toLowerCase();
  if (!production || framed || protocol !== "https:") return false;
  if (["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some(suffix => host === suffix || host.endsWith(`.${suffix}`))) return false;
  const first = host.split(".")[0] ?? "";
  const hosted = ["lovable.app", "gpt-eng.com", "gptengineer.run"].some(suffix => host.endsWith(`.${suffix}`));
  return !(hosted && (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first) || /^project--.+-dev$/.test(first) || /^live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?$/.test(first)));
}

let workerPromise: Promise<ServiceWorkerRegistration | null> | null = null;
export function prepareNotificationWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator) || !canRegisterNotificationWorker(location.hostname, location.protocol, window.parent !== window, import.meta.env.PROD)) return Promise.resolve(null);
  if (!workerPromise) {
    workerPromise = navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then(registration => {
      if (registration.active) return registration;
      return new Promise<ServiceWorkerRegistration>((resolve, reject) => {
        const worker = registration.installing ?? registration.waiting;
        if (!worker) { reject(new Error("Notification worker unavailable")); return; }
        const cleanup = () => { clearTimeout(timer); worker.removeEventListener("statechange", changed); };
        const changed = () => {
          if (worker.state === "activated") { cleanup(); resolve(registration); }
          else if (worker.state === "redundant") { cleanup(); reject(new Error("Notification worker failed")); }
        };
        const timer = window.setTimeout(() => { cleanup(); reject(new Error("Notification worker timed out")); }, 8000);
        worker.addEventListener("statechange", changed);
        changed();
      });
    }).catch(() => { workerPromise = null; return null; });
  }
  return workerPromise;
}

export function requestMealPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!("Notification" in window) || !window.isSecureContext) return Promise.resolve("unsupported");
  // Called synchronously from a language-choice/bell click, before any account save.
  try {
    const request = Notification.permission === "default" ? Notification.requestPermission() : Promise.resolve(Notification.permission);
    return request.then(permission => { window.dispatchEvent(new Event("meal-notification-permission")); return permission; }).catch(() => "default");
  } catch { return Promise.resolve("default"); }
}

export async function showDeviceNotification(title: string, options: NotificationOptions, canSend: () => boolean = () => true): Promise<boolean> {
  if (!("Notification" in window) || Notification.permission !== "granted") return false;
  const registration = await prepareNotificationWorker();
  if (!canSend()) return false;
  if (registration) {
    try { await registration.showNotification(title, options); return true; } catch { /* Desktop fallback below. */ }
  }
  try { new Notification(title, options); return true; } catch { return false; }
}

export function mealSlotStorageKey(date: Date): string | null {
  const period = mealPeriod(date);
  if (period === "general") return null;
  const slot = period === "sunday" ? "lunch" : period;
  return `tiffinblend-meal-alert:${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}:${slot}`;
}

/** Reserve synchronously before delivery, so reloads/language changes cannot spam. */
export function claimMealSlot(storage: Pick<Storage, "getItem" | "setItem">, key: string): boolean {
  try {
    if (storage.getItem(key)) return false;
    storage.setItem(key, "sent");
    return true;
  } catch { return false; } // No reliable throttle means no automatic alert.
}

async function withMealLock<T>(action: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request("tiffinblend-meal-alert", action);
  return action();
}

export async function sendMealNudge(date: Date, name: string, language: MealLanguage, stillSignedIn: () => boolean): Promise<boolean> {
  const key = mealSlotStorageKey(date);
  if (!key || !("Notification" in window) || Notification.permission !== "granted") return false;
  await prepareNotificationWorker();
  return withMealLock(async () => {
    if (!stillSignedIn()) return false;
    let storage: Storage;
    try { storage = localStorage; } catch { return false; }
    if (!claimMealSlot(storage, key)) return false;
    const shown = await showDeviceNotification(mealAlertCopy[language].title, {
      body: greetingsFor(date, name, language)[0] ?? "", lang: language, icon: "/favicon.svg", tag: key,
    }, stillSignedIn);
    if (!shown) { try { storage.removeItem(key); } catch { /* Failed delivery must not claim success. */ } }
    return shown;
  });
}

export async function sendWelcomeNotification(name: string, language: MealLanguage, canSend: () => boolean = () => true): Promise<boolean> {
  const copy = mealAlertCopy[language];
  const shown = await showDeviceNotification(copy.welcome, { body: copy.body.replaceAll("{name}", name), lang: language, icon: "/favicon.svg", tag: "tiffinblend-welcome" }, canSend);
  // A welcome in an active meal slot also covers that slot's reminder.
  if (shown) {
    const key = mealSlotStorageKey(new Date());
    if (key) { try { localStorage.setItem(key, "sent"); } catch { /* Automatic reminders skip blocked storage. */ } }
  }
  return shown;
}