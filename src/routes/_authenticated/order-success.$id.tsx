import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/order-success/$id")({
  head: () => ({ meta: [{ title: "Order Placed — TiffinBlend" }, { name: "description", content: "Your TiffinBlend order has been placed. Track your meal delivery." }, { property: "og:title", content: "Order Placed — TiffinBlend" }, { property: "og:description", content: "Your TiffinBlend order has been placed. Track your meal delivery." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Success,
});

function Success() {
  const { id } = Route.useParams();
  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center bg-card px-6 text-center">
      <CheckCircle2 className="h-28 w-28 text-success" strokeWidth={2.5} />
      <h1 className="mt-6 text-3xl font-extrabold">Your Order is Placed!</h1>
      <p className="mt-2 text-muted-foreground">Please track your live order status here</p>
      <Button asChild className="mt-8 h-12 w-full max-w-xs text-base font-bold">
        <Link to="/orders/$id" params={{ id }}>Track Order Status</Link>
      </Button>
    </div>
  );
}
