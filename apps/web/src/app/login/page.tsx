"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { AuthFrame } from "@/components/dashboard/auth-frame";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { api } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try {
      const r = await api<{ role: "issuer" | "developer" }>("/api/auth/login", { method: "POST", body: { email, password } });
      router.replace(next && next.startsWith("/dashboard") ? next : `/dashboard/${r.data.role}`);
    } catch (err) { setError(err instanceof Error ? err.message : "Sign in failed"); setBusy(false); }
  }
  return (
    <AuthFrame title="Sign in" subtitle="Access the issuer or developer console.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <Field label="Password" htmlFor="password"><Input id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></Field>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted">New to Radian? <Link className="text-secondary hover:underline" href="/register">Create an account</Link></p>
    </AuthFrame>
  );
}
export default function Page() { return <Suspense><LoginForm /></Suspense>; }

