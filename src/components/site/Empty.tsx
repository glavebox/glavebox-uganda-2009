import type { ReactNode } from "react";

export function Empty({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="animate-rise mx-auto flex max-w-md flex-col items-center rounded-3xl border bg-card px-6 py-14 text-center shadow-sm">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-secondary text-navy">{icon}</div>
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children && <p className="mt-2 text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="animate-rise mb-6">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      {sub && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-brand-red px-5 py-3 text-sm font-extrabold text-white shadow-[0_8px_20px_-6px_var(--brand-red)] transition hover:-translate-y-0.5 hover:brightness-95 disabled:opacity-50 disabled:hover:translate-y-0";
export const btnNavy =
  "inline-flex items-center justify-center gap-2 rounded-full bg-navy px-5 py-3 text-sm font-bold text-white transition hover:bg-navy-2 disabled:opacity-50";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-full border bg-card px-5 py-3 text-sm font-bold transition hover:border-navy/30 hover:bg-secondary";
export const inputCls =
  "w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm outline-hidden transition focus:border-brand-blue focus:ring-3 focus:ring-brand-blue/15";
export const panel = "rounded-2xl border bg-card p-5 shadow-sm sm:p-6";
