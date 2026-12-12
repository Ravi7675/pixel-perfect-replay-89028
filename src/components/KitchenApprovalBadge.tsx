export function KitchenApprovalBadge({ status }: { status: string }) {
  const label = status === "approved" ? "Approved & Live" : status === "rejected" ? "Rejected" : "Pending Admin Review";
  const color = status === "approved" ? "bg-success/10 text-success" : status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-scheduled/10 text-scheduled";
  return <p role="status" className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${color}`}>{label}</p>;
}
