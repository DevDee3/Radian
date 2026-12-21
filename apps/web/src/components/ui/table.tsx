import * as React from "react";
import { cn } from "@/lib/utils";

export const TableWrap = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("relative overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface", className)} {...p} />;
export const Table = ({ className, ...p }: React.TableHTMLAttributes<HTMLTableElement>) => <table className={cn("w-full min-w-[640px] text-sm", className)} {...p} />;
export const Th = ({ className, ...p }: React.ThHTMLAttributes<HTMLTableCellElement>) => <th className={cn("border-b border-border px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted", className)} {...p} />;
export const Td = ({ className, ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) => <td className={cn("border-b border-border/60 px-4 py-3 align-top last:border-b-0", className)} {...p} />;
