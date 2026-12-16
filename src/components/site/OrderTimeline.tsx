import { Check } from "lucide-react";
import { mapOrderToEightStages, ORDER_STATUS_LABEL } from "@/lib/format";

export function OrderTimeline({
  status,
  assignmentStatus,
  hasRider,
}: {
  status: string;
  assignmentStatus?: string | null | undefined;
  hasRider?: boolean | undefined;
}) {
  const mapped = mapOrderToEightStages(status, { assignmentStatus, hasRider });

  if (mapped.cancelled) {
    return (
      <div className="rounded-xl bg-destructive/10 p-4 text-sm font-semibold text-destructive">
        This order was cancelled.
      </div>
    );
  }
  if (mapped.refunded) {
    return (
      <div className="rounded-xl bg-secondary p-4 text-sm font-semibold text-foreground">
        This order was refunded.
      </div>
    );
  }

  return (
    <ol className="grid gap-0" aria-label="Order tracking stages">
      {mapped.stages.map((stage, i) => {
        const done = i <= mapped.activeIndex;
        const active = i === mapped.activeIndex;
        return (
          <li key={stage.key} className="relative flex items-start gap-3 pb-4 last:pb-0">
            {i < mapped.stages.length - 1 && (
              <span
                className={`absolute left-[13px] top-7 h-[calc(100%-20px)] w-0.5 ${
                  i < mapped.activeIndex ? "bg-success" : "bg-border"
                }`}
              />
            )}
            <span
              className={`z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold tabular-nums transition ${
                done
                  ? "border-success bg-success text-white"
                  : "border-border bg-card text-muted-foreground"
              } ${active ? "ring-4 ring-success/20 animate-pop" : ""}`}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : stage.step}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={`text-sm leading-tight ${active ? "font-extrabold text-foreground" : done ? "font-semibold" : "text-muted-foreground"}`}>
                {stage.label}
              </p>
              {active && (
                <p className="mt-0.5 text-xs text-muted-foreground">{stage.hint}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "cancelled"
      ? "bg-destructive/10 text-destructive"
      : status === "completed" || status === "delivered"
        ? "bg-success/10 text-success"
        : status === "pending_review" || status === "pending"
          ? "bg-warning/20 text-foreground"
          : "bg-brand-blue/10 text-brand-blue";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>
      {ORDER_STATUS_LABEL[status] ?? status}
    </span>
  );
}
