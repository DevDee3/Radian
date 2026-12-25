"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Chrome, Eye, EyeOff } from "lucide-react";
import { AuthFrame } from "@/components/dashboard/auth-frame";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const ROLES = [
  { id: "issuer", title: "Asset issuer", text: "Register your organisation and assets, define eligibility, watch distribution." },
  { id: "developer", title: "Fintech developer", text: "Register an app, get API keys, embed the SDK." },
] as const;

export default function Page() {
  const router = useRouter();
  const [role, setRole] = useState<"issuer" | "developer">("developer");
  const [displayName, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try {
      await api("/api/auth/register", { method: "POST", body: { email, password, role, displayName } });
      await api("/api/auth/login", { method: "POST", body: { email, password } });
      router.replace(`/dashboard/${role}`);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create account"); setBusy(false); }
  }
  return (
    <AuthFrame title="Create your account" subtitle="Choose how you will use Radian.">
      <form onSubmit={submit} className="space-y-4">
        <div role="radiogroup" aria-label="Account type" className="grid gap-2">
          {ROLES.map(r => (
            <button key={r.id} type="button" role="radio" aria-checked={role === r.id} onClick={() => setRole(r.id)}
              className={cn("cursor-pointer rounded-lg border p-3 text-left transition-colors", role === r.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/50")}>
              <span className="flex items-center justify-between text-sm font-medium">{r.title}{role === r.id && <Check className="h-4 w-4 text-primary" aria-hidden />}</span><span className="block text-xs text-muted">{r.text}</span>
            </button>
          ))}
        </div>
        <Field label="Name" htmlFor="name"><Input id="name" required minLength={2} value={displayName} onChange={e => setName(e.target.value)} /></Field>
        <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <Field label="Password" htmlFor="password" hint="At least 10 characters."><div className="relative"><Input id="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={10} value={password} onChange={e => setPassword(e.target.value)} className="pr-10" /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)} className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted hover:text-foreground">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Field>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating…" : "Create account"}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <Button asChild variant="secondary" className="w-full"><a href={`/api/auth/google/start?role=${role}`}><Chrome className="h-4 w-4" />Create with Google</a></Button>
      <p className="mt-5 text-center text-sm text-muted">Already registered? <Link className="text-secondary hover:underline" href="/login">Sign in</Link></p>
    </AuthFrame>
  );
}
