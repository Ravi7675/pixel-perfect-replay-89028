import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  downloadMasterReport,
  fetchBusinessSummary,
  loadBusinessReport,
} from "@/lib/adminBusiness";
import { AdminCustomers } from "./AdminCustomers";
import { AdminLedger } from "./AdminLedger";

export function AdminBusinessDashboard({
  mode,
  after,
  onPage,
}: {
  mode: "customers" | "finances";
  after: string | null;
  onPage: (cursor: string | null) => void;
}) {
  const qc = useQueryClient();
  const summary = useQuery({
    queryKey: ["admin-business", "summary"],
    queryFn: fetchBusinessSummary,
    refetchInterval: 30000,
  });
  const report = useQuery({
    queryKey: ["admin-business", "master", summary.data],
    queryFn: loadBusinessReport,
    enabled: !!summary.data,
    staleTime: 0,
  });
  return (
    <div className="space-y-4">
      <Button
        className="h-auto w-full whitespace-normal py-3"
        disabled={
          !report.data ||
          report.isFetching ||
          summary.isFetching ||
          report.isError ||
          summary.isError
        }
        onClick={() => {
          if (report.data) downloadMasterReport(report.data);
        }}
      >
        <Download className="size-4 shrink-0" />
        Export Complete Business Report (CSV)
      </Button>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Totals refresh every 30 seconds while open. One report includes finances, every
          customer/order and all expenses.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void qc.invalidateQueries({ queryKey: ["admin-business"] })}
        >
          Refresh
        </Button>
      </div>
      {report.isFetching && (
        <p role="status" className="text-xs text-muted-foreground">
          Preparing the complete business report…
        </p>
      )}
      {(report.isError || summary.isError) && (
        <p role="alert" className="text-sm text-destructive">
          Couldn’t load a complete report. Refresh to retry; incomplete exports are unavailable.
        </p>
      )}
      {summary.isPending && <p role="status">Loading business totals…</p>}
      {summary.data &&
        (mode === "customers" ? (
          <AdminCustomers summary={summary.data} after={after} onPage={onPage} />
        ) : (
          <AdminLedger summary={summary.data} expenses={report.data?.expenses} />
        ))}
    </div>
  );
}
