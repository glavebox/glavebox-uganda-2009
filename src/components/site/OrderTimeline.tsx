import { Check } from "lucide-react";
import { ORDER_FLOW, ORDER_STATUS_LABEL } from "@/lib/format";

export function OrderTimeline({ status }: { status: string }) {
  if (status === "cancelled") return <div className="rounded-xl bg-destructive/10 p-4 text-sm font-semibold text-destructive">This order was cancelled.</div>;
  const idx = ORDER_FLOW.indexOf(status as (typeof ORDER_FLOW)[number]);
  return (
    <ol className="grid gap-0">
      {ORDER_FLOW.map((s, i) => {
        const done = i <= idx;
        return (
          <li key={s} className="relative flex items-center gap-3 pb-4 last:pb-0">
            {i < ORDER_FLOW.length - 1 && <span className={`absolute left-[13px] top-7 h-[calc(100%-20px)] w-0.5 ${i < idx ? "bg-success" : "bg-border"}`} />}
            <span className={`z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs ${done ? "border-success bg-success text-white" : "border-border bg-card text-muted-foreground"} ${i === idx ? "ring-4 ring-success/20" : ""}`}>{done ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
            <span className={`text-sm ${i === idx ? "font-extrabold" : done ? "font-semibold" : "text-muted-foreground"}`}>{ORDER_STATUS_LABEL[s]}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone = status === "cancelled" ? "bg-destructive/10 text-destructive" : status === "completed" || status === "delivered" ? "bg-success/10 text-success" : status === "pending_review" ? "bg-warning/20 text-foreground" : "bg-brand-blue/10 text-brand-blue";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>{ORDER_STATUS_LABEL[status] ?? status}</span>;
}
