import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  businessBalances,
  expenseInput,
  EXPENSE_CATEGORIES,
  type BusinessSummary,
  type Expense,
} from "@/lib/adminBusiness";
import { inr } from "@/lib/pricing";

export function AdminLedger({
  summary,
  expenses,
}: {
  summary: BusinessSummary;
  expenses: Expense[] | undefined;
}) {
  const qc = useQueryClient();
  const [date, setDate] = useState(() =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()),
  );
  const [category, setCategory] = useState<string>("Kitchen Payout");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const add = useMutation({
    mutationFn: async () => {
      const input = expenseInput.parse({
        expense_date: date,
        category,
        description,
        amount: Number(amount),
      });
      const { data, error } = await supabase
        .from("admin_expenses")
        .insert(input)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      setDescription("");
      setAmount("");
      toast.success("Expense / partner payout recorded");
      void qc.invalidateQueries({ queryKey: ["admin-business"] });
    },
    onError: () => toast.error("Couldn’t record this expense. Check the fields and try again."),
  });
  const balances = businessBalances(
    summary.total_collected,
    summary.pending_cod,
    summary.total_expenses,
  );
  return (
    <section className="space-y-4" aria-label="Business ledger">
      <div className="space-y-2 rounded-2xl border border-primary/30 bg-primary/5 p-4">
        <h2 className="font-bold">Net Profit / Balance (Expected)</h2>
        <p className="text-3xl font-extrabold">{inr(balances.expected)}</p>
        <p className="text-sm">
          {inr(summary.total_collected)} collected + {inr(summary.pending_cod)} pending COD
          (expected) − {inr(summary.total_expenses)} spent/payouts
        </p>
        <p className="text-sm font-semibold">Confirmed Cash Balance: {inr(balances.confirmed)}</p>
        <p className="text-xs text-muted-foreground">
          Pending COD has not been received. This balance includes customer receipts, not just
          platform revenue; it reflects only expenses you record.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          ["Gross Order Value", summary.gross_order_value],
          ["Razorpay Online Collected", summary.online_collected],
          ["Cash on Delivery Collected", summary.cod_collected],
          ["TiffinBlend Platform Fees Retained", summary.platform_fees],
          ["Delivery Fees Collected", summary.delivery_fees],
          ["Welcome Promo Discounts Given (TIFFIN50)", summary.welcome_discounts],
          ["Total Collected", summary.total_collected],
          ["Total Spent / Payouts", summary.total_expenses],
          ["Pending COD — Expected", summary.pending_cod],
          ["COD Handling Fees Collected", summary.cod_handling_fees],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border bg-card p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-extrabold">{inr(Number(value))}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Gross order value is item value before discounts, excluding fees, for non-cancelled orders.
        Collections require verified captured Razorpay payments or delivered, paid COD. Retained fees use actual
        stored amounts (normally ₹10 platform fee; Gate Buddy waivers remain ₹0). Discounts cover
        all non-cancelled TIFFIN50 orders.
      </p>
      <form
        className="space-y-3 rounded-2xl border bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!add.isPending) add.mutate();
        }}
      >
        <h2 className="font-bold">Add Expense / Partner Payout</h2>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs">
            Date
            <Input
              aria-label="Expense date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs">
            Category
            <select
              aria-label="Expense category"
              className="h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="block space-y-1 text-xs">
          Description
          <Input
            aria-label="Expense description"
            required
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label className="block space-y-1 text-xs">
          Amount in ₹
          <Input
            aria-label="Expense amount in rupees"
            type="number"
            required
            min="0.01"
            step="0.01"
            max="9999999999.99"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <Button type="submit" disabled={add.isPending}>
          {add.isPending ? "Saving…" : "Record Expense / Payout"}
        </Button>
      </form>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table
          className="w-full min-w-[480px] text-left text-sm"
          aria-label="Expenses and partner payouts"
        >
          <thead className="bg-muted/50">
            <tr>
              {["Date", "Category", "Description", "Amount ₹"].map((label) => (
                <th key={label} scope="col" className="p-3">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {expenses
              ?.slice()
              .sort(
                (a, b) => b.expense_date.localeCompare(a.expense_date) || b.id.localeCompare(a.id),
              )
              .map((expense) => (
                <tr key={expense.id} className="border-t">
                  <td className="whitespace-nowrap p-3">{expense.expense_date}</td>
                  <td className="p-3">{expense.category}</td>
                  <td className="max-w-60 break-words p-3">{expense.description}</td>
                  <td className="whitespace-nowrap p-3">{inr(expense.amount)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!expenses && <p role="status">Preparing expense records…</p>}
      {expenses?.length === 0 && (
        <p className="text-sm text-muted-foreground">No expenses or payouts recorded yet.</p>
      )}
    </section>
  );
}
