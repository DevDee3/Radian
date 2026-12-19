/** Hero diagram: the registry at the centre, with issuers, applications and investors on measured orbits. */
export function OrbitDiagram({ className }: { className?: string }) {
  const nodes = [
    { a: -90, r: 150, label: "Issuer", sub: "registers asset", c: "var(--secondary)" },
    { a: 30, r: 150, label: "Application", sub: "embeds SDK", c: "var(--primary)" },
    { a: 150, r: 150, label: "Investor", sub: "signs in wallet", c: "var(--text-primary)" },
  ];
  const pt = (a: number, r: number) => [200 + r * Math.cos((a * Math.PI) / 180), 200 + r * Math.sin((a * Math.PI) / 180)] as const;
  return (
    <svg viewBox="0 0 400 400" className={className} role="img" aria-label="Diagram: Radian registry at the centre, connecting issuers, applications and investors">
      <defs><radialGradient id="core" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="var(--primary)" stopOpacity=".55" /><stop offset="1" stopColor="var(--primary)" stopOpacity="0" /></radialGradient></defs>
      <circle cx="200" cy="200" r="120" fill="url(#core)" />
      {[70, 110, 150, 190].map((r, i) => <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="var(--border)" strokeDasharray={i === 2 ? "0" : "3 6"} strokeOpacity={i === 2 ? 1 : .7} />)}
      {/* angle ticks every π/6 on the outer ring */}
      {Array.from({ length: 12 }, (_, i) => { const [x1, y1] = pt(i * 30, 186); const [x2, y2] = pt(i * 30, 194); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--text-secondary)" strokeOpacity=".6" />; })}
      {nodes.map(n => { const [x, y] = pt(n.a, n.r); return <line key={n.label} x1="200" y1="200" x2={x} y2={y} stroke="var(--primary)" strokeOpacity=".7" strokeWidth="1.5" />; })}
      <g className="animate-orbit" style={{ transformOrigin: "200px 200px" }}>
        <circle cx="200" cy="10" r="3.5" fill="var(--secondary)" /><circle cx="390" cy="200" r="2.5" fill="var(--text-secondary)" />
      </g>
      <circle cx="200" cy="200" r="26" fill="var(--surface)" stroke="var(--primary)" strokeWidth="2" />
      <text x="200" y="198" textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--text-primary)">REGISTRY</text>
      <text x="200" y="210" textAnchor="middle" fontSize="7" fill="var(--text-secondary)">+ API + SDK</text>
      {nodes.map(n => {
        const [x, y] = pt(n.a, n.r);
        return (<g key={n.label}><circle cx={x} cy={y} r="22" fill="var(--surface)" stroke={n.c} strokeWidth="2" />
          <text x={x} y={y - 1} textAnchor="middle" fontSize="8" fontWeight="600" fill="var(--text-primary)">{n.label}</text>
          <text x={x} y={y + 9} textAnchor="middle" fontSize="6" fill="var(--text-secondary)">{n.sub}</text></g>);
      })}
    </svg>
  );
}
