import { acplusUiClasses } from "@/lib/design-system";
import { cn } from "@/lib/utils";

type KpiCardProps = {
  title: string;
  value: string;
  footer?: string;
  tone?: "default" | "warn" | "critical" | "ok";
};

const toneRing: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  default: "ring-slate-200/80",
  warn: "ring-amber-200",
  critical: "ring-red-200",
  ok: "ring-emerald-200",
};

export function KpiCard({
  title,
  value,
  footer = "On refresh",
  tone = "default",
}: KpiCardProps) {
  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl bg-white shadow-[0_8px_24px_-18px_rgba(0,122,139,0.45)] ring-1",
        toneRing[tone],
      )}
    >
      <div className={cn(acplusUiClasses.cardHeader, "px-4 py-3.5")}>
        <h3 className={acplusUiClasses.cardTitle}>{title}</h3>
      </div>
      <div className="px-4 py-5">
        <p className={acplusUiClasses.cardValue}>{value}</p>
        <p className={acplusUiClasses.cardFooter}>{footer}</p>
      </div>
    </article>
  );
}
