"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Chrome, Eye, EyeOff } from "lucide-react";

import { AuthFrame } from "@/components/dashboard/auth-frame";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { api } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const googleError = params.get("error");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
        <Field label="Password" htmlFor="password"><div className="relative"><Input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="pr-10" /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)} className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted hover:text-foreground">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Field>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <Button asChild variant="secondary" className="w-full"><a href="/api/auth/google/start"><Chrome className="h-4 w-4" />Continue with Google</a></Button>
      {googleError && <p className="mt-3 text-sm text-danger" role="alert">{googleError === "google_not_configured" ? "Google sign-in is not configured yet." : googleError}</p>}
      <p className="mt-5 text-center text-sm text-muted">New to Radian? <Link className="text-secondary hover:underline" href="/register">Create an account</Link></p>
    </AuthFrame>
  );
}
export default function Page() { return <Suspense><LoginForm /></Suspense>; }

