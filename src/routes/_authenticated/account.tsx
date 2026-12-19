import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChefHat, Bike, Shield, MapPin, ReceiptText, Store, LogOut, ChevronRight, Languages, Headset, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRoles } from "@/lib/auth";
import { ADMIN_EMAIL } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { AdminPendingBadge } from "@/components/AdminApprovalAlerts";
import { usePreferredLanguage } from "@/lib/preferredLanguage";
import { LANGUAGES } from "@/lib/mealLanguages";
import { SupportChatDialog } from "@/components/SupportChat";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Account — TiffinBlend" },
      { name: "description", content: "Manage your TiffinBlend profile, addresses and orders." },
      { property: "og:title", content: "Account — TiffinBlend" },
      { property: "og:description", content: "Manage your TiffinBlend profile, addresses and orders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Account,
});

function Row({
  to,
  icon,
  label,
  sub,
  badge,
}: {
  to: "/doorsteps" | "/orders" | "/partner/register" | "/partner/kitchen" | "/partner/delivery" | "/admin";
  icon: React.ReactNode;
  label: string;
  sub?: string;
  badge?: React.ReactNode;
}) {
  return (
    <Link to={to} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5">
      <span className="text-primary">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
      </span>
      <span className="flex items-center gap-2">
        {badge}
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </span>
    </Link>
  );
}

function Account() {
  const [supportOpen, setSupportOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { language, openPicker } = usePreferredLanguage();
  const { user } = Route.useRouteContext();
  const roles = useRoles(user.id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const profile = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => (await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle()).data,
  });
  const isAdmin = roles.data?.isAdmin && user.email?.toLowerCase() === ADMIN_EMAIL;

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const deleteAccount = async () => {
    const confirmed = window.prompt("Type DELETE to permanently delete your TiffinBlend account and saved addresses:");
    if (confirmed !== "DELETE") {
      if (confirmed !== null) toast.error("Type DELETE in capital letters to confirm.");
      return;
    }
    setDeleting(true);
    try {
      await supabase.from("doorsteps").delete().eq("user_id", user.id);
      await supabase.from("profiles").delete().eq("id", user.id);
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut();
      toast.success("Your account data has been removed and you have been signed out.");
      navigate({ to: "/auth", replace: true });
    } catch {
      toast.error("Could not delete account right now. Please contact support.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4 p-4">
      <div className="daily-primary rounded-2xl bg-primary p-5 text-primary-foreground">
        <p className="text-xl font-extrabold">{profile.data?.full_name || "Hello!"}</p>
        <p className="text-sm opacity-90">{user.email}</p>
        {profile.data?.phone && <p className="text-sm opacity-90">{profile.data.phone}</p>}
      </div>
      <div className="divide-y rounded-2xl border bg-card">
        <button type="button" onClick={openPicker} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-left">
          <Languages className="h-5 w-5 text-primary" aria-hidden="true" />
          <span>
            <span className="block text-sm font-semibold">Preferred Language</span>
            <span className="block text-xs text-muted-foreground">{LANGUAGES.find((option) => option.code === language)?.label}</span>
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </button>
        <Row to="/orders" icon={<ReceiptText className="h-5 w-5" />} label="My Orders" />
        <Row to="/doorsteps" icon={<MapPin className="h-5 w-5" />} label="Saved Doorsteps" sub="Home, Work/PG, Other" />
        <button type="button" onClick={() => setSupportOpen(true)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-left">
          <Headset className="h-5 w-5 text-primary" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">TiffinBlend AI Help &amp; Support</span>
            <span className="block truncate text-xs text-muted-foreground">Instant answers &amp; WhatsApp support</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </div>
      <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Switch Role</h2>
      <div className="divide-y rounded-2xl border bg-card">
        <Row to="/partner/register" icon={<Store className="h-5 w-5" />} label="Register Your Kitchen" sub="0% commission for new partners" />
        <Row to="/partner/kitchen" icon={<ChefHat className="h-5 w-5" />} label="Kitchen Partner View" sub="Orders, menu, earnings" />
        <Row to="/partner/delivery" icon={<Bike className="h-5 w-5" />} label="Delivery Partner View" />
        {isAdmin && <Row to="/admin" icon={<Shield className="h-5 w-5" />} label="Admin Overview" badge={<AdminPendingBadge />} />}
      </div>
      <Button variant="outline" className="w-full text-destructive" onClick={signOut}>
        <LogOut className="h-4 w-4" /> Log Out
      </Button>
      <Button variant="ghost" className="w-full text-xs text-destructive hover:bg-destructive/10" disabled={deleting} onClick={deleteAccount}>
        <Trash2 className="mr-1.5 h-3.5 w-3.5" /> {deleting ? "Deleting Account..." : "Delete Account"}
      </Button>
      <SupportChatDialog
        open={supportOpen}
        onOpenChange={setSupportOpen}
        customerName={profile.data?.full_name || (typeof user.user_metadata["full_name"] === "string" ? user.user_metadata["full_name"] : "Customer")}
      />
    </div>
  );
}
