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

/** Only missing SMS configuration allows an isolated demo; other errors remain errors. */
export function smsUnavailable(code: string | undefined, message: string): boolean {
  return ["phone_provider_disabled", "sms_provider_not_configured", "sms_provider_disabled"].includes(code ?? "") || /phone provider is disabled|sms provider.*not (configured|enabled)|unsupported phone provider|phone logins are disabled/i.test(message);
}

export function verifyDemoOtp(code: string, issuedAt: number, now: number): boolean {
  return code === "123456" && now >= issuedAt && now - issuedAt <= 300000;
}
