import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buddyShareUrl, type BuddyInvite } from "@/lib/homestyle";
import { formatScheduleDate, formatWindow } from "@/lib/deliverySchedule";
export function GateBuddyCard({ kitchenId, kitchenName, invite = null, draft = null }: { kitchenId: string; kitchenName: string; invite?: BuddyInvite | null; draft?: { date: string; time: string } | null }) {
  const share = () => {
    const slotInvite = invite ?? (draft ? { orderId: null, kitchenId, ...draft } : null);
    const link = buddyShareUrl(window.location.origin, kitchenId, slotInvite);
    const slot = slotInvite ? `${formatScheduleDate(slotInvite.date)}, ${formatWindow(slotInvite.time)}` : "a scheduled meal";
    const text = `Join me for ${slot} from ${kitchenName} on TiffinBlend! ${invite?.orderId ? "Neighbors ordering from the same kitchen to the same PG / Tech-Park address and delivery window get delivery & platform fees waived on their new order." : "Choose a scheduled slot and place your order, then share your confirmed slot to unlock Gate Buddy for a neighbor."} ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };
  return <section className="rounded-2xl border bg-card p-4">
    <h2 className="text-sm font-bold">🏢 PG / Tech-Park Gate Buddy</h2>
    <p className="mt-2 text-xs text-muted-foreground">{invite?.orderId ? "Share your slot. A different signed-in neighbor gets ₹0 delivery & platform fees after their address, kitchen and window are verified. Your original order stays unchanged." : "Invite your neighbors on WhatsApp. Fee waivers require an existing neighbor order at the same address, kitchen and scheduled window; sharing alone does not waive fees."}</p>
    <Button type="button" variant="outline" className="mt-3 w-full" onClick={share}><Share2 className="h-4 w-4" />{invite || draft ? "Share slot on WhatsApp" : "Invite Gate Buddy on WhatsApp"}</Button>
  </section>;
}
