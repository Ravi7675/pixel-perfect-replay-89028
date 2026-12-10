export const HOMESTYLE_PREFERENCES = ["Less Spicy", "Less Oil", "Ghee Roti", "No Onion/Garlic"] as const;
export const GATE_DROP_NOTE = "Leave with PG Security / Office Reception — no call needed";

export function appendPreference(note: string, preference: string): string {
  if (note.split(/[,;\n]/).some((part) => part.trim().toLowerCase() === preference.toLowerCase())) return note;
  return [note.trim(), preference].filter(Boolean).join(", ").slice(0, 500);
}