<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Persist checkout delivery choices and fee totals through the authenticated order RPC; price calculations in the browser are previews, not trusted totals.
- Keep SMS demo verification isolated from real sessions and order creation; a public test code must never authenticate an existing phone account.
- Read the public phone-provider flag through a server function before sending OTP; only missing SMS configuration may enable the isolated demonstration.
- Use shared delivery schedule, order timing and preference helpers plus ScheduledBadge across customer and partner views so exact times, countdowns and gate-drop instructions stay consistent.
- Enforce cancellation and coupon limits inside order RPCs, serialize status changes with row locks and coupon inserts per customer, and persist stage timestamps plus preparation estimates on orders to prevent races and keep tracking consistent.
- Leave online checkout disabled until a payment connection and server-verified payment confirmation exist; never simulate a paid scheduled order.
- Online payments use private payment_checkouts snapshots and Razorpay gateway server helpers; only the service-role completion RPC creates orders after captured INR payment verification, ensuring retries are idempotent.
- Kitchen application status uses owner-scoped queries and filtered Realtime UPDATE subscriptions; refresh query keys after admin decisions so pending/rejected owners are not filtered out.
- Mount one admin approval-alert provider at the root, gated by the existing role query and authorized email, with filtered Realtime events, exact pending counts and session-scoped deduplication; existing RLS remains the access authority and consumers share one subscription.
- Apply weekday themes centrally through CSS semantic tokens and the root's client-only local-day hook, refreshing at local midnight and tab focus; keep food/status tokens independent so branding never changes their meaning.
- Keep daily gradient endpoints unshaded and kitchen details on neutral cards; use a four-column, safe-area-aware bottom navigation so bright branding does not compromise mobile layout.

- Compute weekday streaks and assign Friday rewards in shared database functions and the order-insert trigger, so client displays cannot grant rewards.
- Verify Gate Buddy location, kitchen, slot and distinct customer before pricing payment snapshots; retain confirmed snapshot totals at payment completion, so retries never change a paid amount.
- Keep device meal alerts in one notification helper with a notification-only worker (no fetch/caching), published-site registration guards, click-initiated permission and persistent local-day slot claims; this prevents preview interception and duplicate reminders.
- Keep support FAQ matching local and the visible chat on AI Elements, with order cancellations delegated to the existing authenticated handler; this provides instant answers without external model charges or a second mutation path.
- Share rider GPS only after an atomic per-order rider claim, through the role-checked order RPC on a 10-second fresh-fix watchPosition cadence; customer maps use client-only Leaflet, filtered order Realtime and labeled area-estimate endpoints so competing riders cannot overwrite locations, private addresses stay local and no road-route accuracy is implied.
- Keep business reporting behind the shared verified-email-and-role admin guard, aggregate finances in SQL, and reuse business_order_collected for ledger totals, customer spending and history labels so captured online receipts never depend on delivery status.
- Generate weekly AI narratives only on an admin action from SQL aggregates, with a persisted per-week claim and Gateway calls behind the verified admin boundary; this prevents duplicate charges and keeps customer details out of prompts.
- For the two Vercel production origins, configure the Cloud Auth SDK with the project's published Lovable broker URL and return to the current origin; retain the generated managed helper elsewhere and SDK-owned state validation so Vercel needs no OAuth proxy or hosting change.
