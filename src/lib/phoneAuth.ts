/** Normalise an Indian mobile number to its 10 digits, or null if invalid. */
export function normalizeIndianMobile(input: string): string | null {
  let d = input.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** Mobile-number accounts sign in with a hidden, fixed email derived from the number. */
export function phoneToAuthEmail(mobile10: string): string {
  return `91${mobile10}@phone.tiffinblend.app`;
}
