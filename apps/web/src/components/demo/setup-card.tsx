export function SetupCard({ what }: { what: string }) {
  return (
    <div role="alert" className="mx-auto max-w-xl rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
      <h2 className="text-base font-semibold">{what} needs a Radian publishable key</h2>
      <p className="mt-2">
        No <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_DEMO_RADIAN_KEY</code> is set, so nothing is loaded. No data is faked.
      </p>
      <ol className="mt-3 list-decimal space-y-1 pl-5">
        <li>Run <code className="rounded bg-amber-100 px-1">pnpm db:migrate &amp;&amp; pnpm db:seed</code> (creates the demo developer account and app).</li>
        <li>Sign in as <code className="rounded bg-amber-100 px-1">developer@radian.demo</code> and create a publishable key (<code>rdn_pk_…</code>) for the app, allowing this origin.</li>
        <li>Put it in <code className="rounded bg-amber-100 px-1">.env.local</code> as <code>NEXT_PUBLIC_DEMO_RADIAN_KEY</code> and restart the dev server.</li>
      </ol>
      <p className="mt-3 text-xs">Only publishable keys belong in the browser. Never use an <code>rdn_sk_</code> key here.</p>
    </div>
  );
}
