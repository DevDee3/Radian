"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function CodeBlock({ code, language, className, label }: { code: string; language?: string; className?: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  }
  return (
    <div className={cn("overflow-hidden rounded-[var(--radius-card)] border border-border bg-[#0A1120]", className)}>
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <span className="text-xs text-muted">{label ?? language ?? "code"}</span>
        <button onClick={copy} aria-label="Copy code" className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted hover:text-foreground">
          {copied ? <><Check className="h-3.5 w-3.5 text-success" />Copied</> : <><Copy className="h-3.5 w-3.5" />Copy</>}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed"><code className="font-mono text-foreground/90">{code}</code></pre>
    </div>
  );
}
