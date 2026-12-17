import { ADMIN_EMAIL } from "./constants";

export function canReceiveKitchenAlerts(email: string | undefined, isAdmin: boolean) {
  return isAdmin && email?.toLowerCase() === ADMIN_EMAIL;
}

export function pendingKitchenAlert(row: Record<string, unknown>) {
  if (row["status"] !== "pending" || typeof row["id"] !== "string" || typeof row["name"] !== "string" || typeof row["area"] !== "string") return null;
  return { id: row["id"], message: `New Kitchen Approval Request: ${row["name"]} in ${row["area"]}` };
}

export function fastApprovalUrl(phone: string | null, name: string, area: string) {
  const digits = phone?.replace(/\D/g, "") ?? "";
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  const text = `Hi Admin, please review my TiffinBlend kitchen application: ${name} in ${area}. Status: Pending Admin Review. Please approve my kitchen when ready. Thank you!`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}