import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentIndiaWeek } from "@/lib/adminWeekly";
import { generateAdminWeeklySummary, getAdminWeeklySummary } from "@/lib/adminWeekly.functions";
import { inr } from "@/lib/pricing";

export function AdminWeeklySummary() {
  const week = currentIndiaWeek();
  const load = useServerFn(getAdminWeeklySummary);
  const generate = useServerFn(generateAdminWeeklySummary);
  const qc = useQueryClient();
  const queryKey = ["admin-weekly-summary", week];
  const query = useQuery({ queryKey, queryFn: () => load({ data: { week } }), retry: false });
  const mutation = useMutation({
    mutationFn: () => generate({ data: { week } }),
    retry: false,
    onSettled: () => qc.invalidateQueries({ queryKey }),
  });
  const saved = query.data?.saved;
  const blocked = saved?.status === "generating" || saved?.status === "unknown";
  const totals = query.data?.metrics.current;
  return (
    <section
      aria-label="Weekly AI business summary"
      className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <Sparkles className="mt-1 size-5 shrink-0 text-primary" />
        <div className="min-w-0">
          <h2 className="text-lg font-bold">Weekly AI Summary</h2>
          <p className="text-sm text-muted-foreground">
            {week} – {query.data?.metrics.week_end ?? "Sunday"} · India time · Week to date
          </p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        AI Gateway reviews aggregate orders and expenses only—no customer contacts, addresses or
        expense descriptions. Generate manually using AI credits; reopening this page does not
        generate again.
      </p>
      {query.isPending && <p role="status">Loading weekly records…</p>}
      {query.isError && (
        <p role="alert">
          Couldn’t load weekly records.{" "}
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Retry weekly records
          </Button>
        </p>
      )}
      {totals && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Orders this week", totals.total_orders],
            ["Confirmed collected", inr(totals.total_collected)],
            ["Pending COD (expected)", inr(totals.pending_cod)],
            ["Recorded expenses", inr(totals.total_expenses)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-muted p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 font-bold">{value}</p>
            </div>
          ))}
        </div>
      )}
      {saved?.summary && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Saved snapshot:{" "}
            {saved.generated_at
              ? new Date(saved.generated_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
              : "Earlier generation"}{" "}
            IST. Figures above are current; regenerate to update the narrative.
          </p>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{saved.summary}</p>
          <p className="text-xs text-muted-foreground">
            AI-generated interpretation. Verify against the ledger; recorded balance is not audited
            net profit.
          </p>
        </div>
      )}
      {!saved?.summary && query.data && !mutation.isPending && (
        <p className="text-sm text-muted-foreground">
          Generate this week’s order highlights, money summary, expense breakdown and suggested next
          steps.
        </p>
      )}
      {(mutation.isPending || saved?.status === "generating") && (
        <p role="status" className="text-sm">
          Generating weekly summary… This can take a minute. No duplicate request will be sent.
        </p>
      )}
      {saved?.error_message && (
        <p role="alert" className="text-sm text-destructive">
          {saved.error_message}
          {saved.gateway_log_id ? ` Reference: ${saved.gateway_log_id}` : ""}
        </p>
      )}
      {mutation.isError && (
        <p role="alert" className="text-sm text-destructive">
          Couldn’t finish or save the summary. Refresh its status before trying again.
        </p>
      )}
      {mutation.data && !mutation.isPending && (
        <p role="status" className="text-sm">
          {mutation.data.message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          className="h-auto whitespace-normal"
          disabled={!query.data || query.isError || mutation.isPending || blocked}
          onClick={() => mutation.mutate()}
        >
          <Sparkles className="size-4 shrink-0" />
          {saved?.summary ? "Regenerate Weekly AI Summary" : "Generate Weekly AI Summary"}
        </Button>
        {blocked && (
          <Button variant="outline" onClick={() => void query.refetch()}>
            Refresh summary status
          </Button>
        )}
      </div>
    </section>
  );
}
