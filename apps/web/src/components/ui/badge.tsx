import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badge = cva("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    tone: {
      neutral: "border-border bg-surface-2 text-muted",
      info: "border-primary/40 bg-primary/10 text-primary",
      cyan: "border-secondary/40 bg-secondary/10 text-secondary",
      success: "border-success/40 bg-success/10 text-success",
      warning: "border-warning/40 bg-warning/10 text-warning",
      danger: "border-danger/40 bg-danger/10 text-danger",
    },
  },
  defaultVariants: { tone: "neutral" },
});
export const Badge = ({ tone, className, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badge>) => <span className={cn(badge({ tone }), className)} {...p} />;

export const statusTone = (s: string): VariantProps<typeof badge>["tone"] =>
  ({ confirmed: "success", approved: "success", active: "success", delivered: "success", failed: "danger", rejected: "danger", expired: "danger", pending: "warning", submitted: "warning", prepared: "neutral", requested: "warning", draft: "neutral", paused: "warning" } as const)[s as "confirmed"] ?? "neutral";
