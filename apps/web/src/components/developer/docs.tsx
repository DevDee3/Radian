import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CodeBlock } from "@/components/dashboard/code-block";

export const DocTitle = ({ title, lead }: { title: string; lead?: string }) => (
  <header className="mb-8 border-b border-border pb-6"><h1 className="text-3xl font-semibold tracking-tight">{title}</h1>{lead && <p className="mt-3 max-w-2xl text-base text-muted">{lead}</p>}</header>
);
export const H2 = ({ id, children }: { id: string; children: ReactNode }) => <h2 id={id} className="mb-3 mt-10 scroll-mt-20 text-xl font-semibold tracking-tight">{children}</h2>;
export const H3 = ({ children }: { children: ReactNode }) => <h3 className="mb-2 mt-6 text-base font-semibold">{children}</h3>;
export const P = ({ children }: { children: ReactNode }) => <p className="my-3 max-w-3xl text-[15px] leading-relaxed text-foreground/85">{children}</p>;
export const UL = ({ children }: { children: ReactNode }) => <ul className="my-3 max-w-3xl list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-foreground/85">{children}</ul>;
export const C = ({ children }: { children: ReactNode }) => <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[13px] text-secondary">{children}</code>;
export const Code = ({ code, language, label }: { code: string; language?: string; label?: string }) => <CodeBlock className="my-4" code={code} language={language} label={label} />;

export function Note({ tone = "info", title, children }: { tone?: "info" | "warning"; title?: string; children: ReactNode }) {
  return (
    <aside className={cn("my-5 max-w-3xl rounded-[var(--radius-card)] border px-4 py-3 text-sm", tone === "warning" ? "border-warning/40 bg-warning/5" : "border-primary/30 bg-primary/5")}>
      {title && <p className={cn("mb-1 font-semibold", tone === "warning" ? "text-warning" : "text-primary")}>{title}</p>}
      <div className="leading-relaxed text-foreground/85">{children}</div>
    </aside>
  );
}

export function DocTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="my-4 overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
      <table className="w-full text-sm">
        <thead><tr>{head.map(h => <th key={h} className="border-b border-border px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-border/60 px-4 py-2.5 align-top last:border-b-0">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

const METHOD_TONE: Record<string, string> = { GET: "text-success border-success/40 bg-success/10", POST: "text-primary border-primary/40 bg-primary/10", PATCH: "text-warning border-warning/40 bg-warning/10", DELETE: "text-danger border-danger/40 bg-danger/10" };

export function Endpoint({ method, path, auth, summary, body, response, notes, errors }: {
  method: string; path: string; auth: string; summary: string; body?: string; response?: string; notes?: ReactNode; errors?: string;
}) {
  return (
    <section className="my-5 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className={cn("rounded-md border px-2 py-0.5 font-mono text-xs font-semibold", METHOD_TONE[method])}>{method}</span>
        <code className="break-all font-mono text-sm">{path}</code>
      </div>
      <p className="mt-3 text-sm text-foreground/85">{summary}</p>
      <p className="mt-2 text-xs text-muted"><span className="font-medium uppercase tracking-wider">Auth</span> · {auth}</p>
      {notes && <div className="mt-2 text-sm text-foreground/80">{notes}</div>}
      {body && <Code code={body} language="json" label="Request body" />}
      {response && <Code code={response} language="json" label="Response" />}
      {errors && <p className="text-xs text-muted"><span className="font-medium uppercase tracking-wider">Errors</span> · {errors}</p>}
    </section>
  );
}
