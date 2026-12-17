import { FoodImage } from "@/components/FoodImage";
import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Clock, Phone, Star } from "lucide-react";
import { toast } from "sonner";
import { kitchenQuery } from "@/lib/queries";
import { useCart } from "@/lib/cart";
import { useVegMode } from "@/lib/vegMode";
import { inr } from "@/lib/pricing";
import { VegMark } from "@/components/VegMark";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/kitchen/$id")({
  loader: async ({ context, params }) => {
    const k = await context.queryClient.ensureQueryData(kitchenQuery(params.id));
    if (!k) throw notFound();
    return { name: k.name, cuisine: k.cuisine };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} — TiffinBlend` },
          { name: "description", content: `Order ${loaderData.cuisine} tiffins from ${loaderData.name} on TiffinBlend.` },
          { property: "og:title", content: loaderData.name },
          { property: "og:description", content: `${loaderData.cuisine} tiffins on TiffinBlend` },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Kitchen — TiffinBlend" }, { name: "description", content: "Explore home-style kitchen menus on TiffinBlend." }, { property: "og:title", content: "Kitchen — TiffinBlend" }, { property: "og:description", content: "Explore home-style kitchen menus on TiffinBlend." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }],
  }),
  component: KitchenPage,
  notFoundComponent: () => (
    <div className="p-8 text-center">
      <p className="font-semibold">Kitchen not found</p>
      <Link to="/" className="mt-3 inline-block text-primary">Back to home</Link>
    </div>
  ),
  errorComponent: ({ error }: ErrorComponentProps) => <div className="p-8 text-center text-sm">{error instanceof Error ? error.message : "Something went wrong"}</div>,
});

function KitchenPage() {
  const { id } = Route.useParams();
  const { data: k } = useSuspenseQuery(kitchenQuery(id));
  const { cart, add, setQty, replaceWith, count, itemTotal } = useCart();
  const { vegMode } = useVegMode();
  const [pending, setPending] = useState<null | { dish_id: string; name: string; price: number; is_veg: boolean }>(null);
  if (!k) return null;
  const dishes = k.dishes.filter((d) => !vegMode || d.is_veg).sort((a, b) => Number(b.in_stock) - Number(a.in_stock));

  const onAdd = (d: (typeof dishes)[number]) => {
    const line = { dish_id: d.id, name: d.name, price: d.price, is_veg: d.is_veg };
    if (add({ id: k.id, name: k.name }, line) === "conflict") setPending(line);
    else toast.success(`${d.name} added`);
  };

  return (
    <div>
      <FoodImage src={k.image_url} alt={`Food from ${k.name}`} className="h-44 w-full" />
      <div className="border-b border-t-2 border-b-border border-t-primary bg-card px-4 pb-5 pt-3 text-card-foreground">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-accent-foreground"><ArrowLeft className="h-4 w-4" /> Back</Link>
        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold">{k.name}</h1>
            <p className="text-sm text-muted-foreground">{k.cuisine} · {k.area}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" /> {k.prep_time_mins} mins</p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="flex items-center gap-0.5 rounded-md bg-success px-1.5 py-0.5 text-xs font-bold text-primary-foreground">
            {Number(k.rating).toFixed(1)} <Star className="h-3 w-3 fill-current" />
          </span>
          <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${k.is_open ? "bg-success text-primary-foreground" : "bg-foreground/80 text-background"}`}>
            {k.is_open ? "OPEN NOW" : "CLOSED"}
          </span>
          {k.phone && (
            <a href={`tel:${k.phone}`} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-card-foreground">
              <Phone className="h-3 w-3" /> Call
            </a>
          )}
        </div>
        {!k.is_open && <p className="mt-2 text-xs font-medium text-muted-foreground">This kitchen is closed right now. You can browse the menu.</p>}
      </div>

      {vegMode && <p className="mx-4 mt-3 rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-xs font-semibold text-success">Veg Mode is on — vegetarian dishes only.</p>}
      {vegMode && dishes.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No vegetarian dishes in this kitchen.</p>}
      <ul className="divide-y px-4">
        {dishes.map((d) => {
          const inCart = cart?.kitchen_id === k.id ? cart.lines.find((l) => l.dish_id === d.id) : undefined;
          const disabled = !k.is_open || !d.in_stock;
          return (
            <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-4">
              <div className="min-w-0">
                <VegMark veg={d.is_veg} />
                <h3 className="mt-1 font-semibold">{d.name}</h3>
                <p className="text-sm font-semibold">{inr(d.price)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{d.description}</p>
                {!d.in_stock && <p className="mt-1 text-xs font-semibold text-destructive">Out of stock</p>}
              </div>
              <div className="flex w-28 flex-col items-center">
                <FoodImage src={d.image_url} alt={d.name} className="h-24 w-28 rounded-xl" />
                <div className="-mt-4">
                {inCart ? (
                  <div className="flex items-center rounded-lg border border-primary bg-card font-bold text-accent-foreground">
                    <button className="px-3 py-1.5" aria-label={`Remove one ${d.name}`} onClick={() => setQty(d.id, inCart.qty - 1)}>−</button>
                    <span className="w-5 text-center text-sm">{inCart.qty}</span>
                    <button className="px-3 py-1.5" aria-label={`Add one more ${d.name}`} disabled={disabled} onClick={() => onAdd(d)}>+</button>
                  </div>
                ) : (
                  <Button variant="outline" disabled={disabled} onClick={() => onAdd(d)} className="border-primary bg-card font-bold text-accent-foreground" aria-label={`Add ${d.name}`}>
                    ADD +
                  </Button>
                )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {count > 0 && cart?.kitchen_id === k.id && (
        <Link to="/cart" className="fixed inset-x-0 bottom-[calc(4rem_+_env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center justify-between rounded-xl border border-primary bg-card px-4 py-3 text-accent-foreground shadow-lg">
          <span className="text-sm font-semibold">{count} item{count > 1 ? "s" : ""} · {inr(itemTotal)}</span>
          <span className="font-bold">View Cart →</span>
        </Link>
      )}

      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace cart items?</AlertDialogTitle>
            <AlertDialogDescription>
              Your cart has items from {cart?.kitchen_name}. Clear it and add from {k.name}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep cart</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (pending) replaceWith({ id: k.id, name: k.name }, pending); setPending(null); }}>
              Clear & add
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
