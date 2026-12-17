import { MessageCircle } from "lucide-react";
import { ADMIN_WHATSAPP } from "@/lib/constants";
import { fastApprovalUrl } from "@/lib/kitchenAlerts";
import { Button } from "@/components/ui/button";

export function KitchenFastApproval({ name, area }: { name: string; area: string }) {
  const url = fastApprovalUrl(ADMIN_WHATSAPP, name, area);
  return <div className="mt-4 space-y-2">
    {url ? <Button asChild variant="outline" className="h-auto w-full whitespace-normal py-3"><a href={url} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4 shrink-0" />Ping Admin on WhatsApp for Fast Approval</a></Button> : <><Button variant="outline" disabled className="h-auto w-full whitespace-normal py-3"><MessageCircle className="h-4 w-4 shrink-0" />Ping Admin on WhatsApp for Fast Approval</Button><p className="text-xs text-muted-foreground">WhatsApp approval contact is not configured yet. Your application is already awaiting admin review.</p></>}
  </div>;
}