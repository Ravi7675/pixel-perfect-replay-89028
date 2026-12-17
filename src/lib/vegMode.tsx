import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export const VEG_MODE_KEY = "tiffinblend-veg-mode";
const VegModeContext = createContext({ vegMode: false, setVegMode: (_value: boolean) => {} });
export function VegModeProvider({ children }: { children: ReactNode }) {
  const [vegMode, update] = useState(false);
  useEffect(() => {
    try { update(localStorage.getItem(VEG_MODE_KEY) === "true"); } catch { /* Storage can be unavailable. */ }
  }, []);
  const setVegMode = (value: boolean) => {
    update(value);
    try { localStorage.setItem(VEG_MODE_KEY, String(value)); } catch { /* Keep the current session usable. */ }
  };
  return <VegModeContext.Provider value={{ vegMode, setVegMode }}>{children}</VegModeContext.Provider>;
}
export function useVegMode() { return useContext(VegModeContext); }