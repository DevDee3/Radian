// Self-contained, namespaced styles. All colours come from CSS variables so hosts can theme via the `theme` prop
// or by overriding --rdn-* on any ancestor. Defaults follow the Radian institutional palette.
export const STYLE_ID = "radian-sdk-styles";

export const CSS = `
.rdn-root{--rdn-bg:#080D18;--rdn-surface:#101827;--rdn-surface-2:#151F31;--rdn-primary:#527BFF;--rdn-secondary:#39C6E6;--rdn-text:#F5F7FC;--rdn-muted:#929DB1;--rdn-border:#243149;--rdn-ok:#3DD598;--rdn-warn:#F5B94A;--rdn-bad:#FF6B7A;--rdn-radius:10px;--rdn-pad:16px;
  font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--rdn-text);line-height:1.45;box-sizing:border-box}
.rdn-root[data-mode="light"]{--rdn-bg:#F5F7FC;--rdn-surface:#FFFFFF;--rdn-surface-2:#EEF2FA;--rdn-text:#0E1627;--rdn-muted:#566176;--rdn-border:#D6DDEB}
.rdn-root[data-density="compact"]{--rdn-pad:11px}
.rdn-root *,.rdn-root *::before,.rdn-root *::after{box-sizing:inherit}
.rdn-grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.rdn-card{background:var(--rdn-surface);border:1px solid var(--rdn-border);border-radius:var(--rdn-radius);padding:var(--rdn-pad)}
.rdn-card.rdn-click{cursor:pointer;text-align:left;width:100%;font:inherit;color:inherit;transition:border-color .15s,transform .15s}
.rdn-card.rdn-click:hover{border-color:var(--rdn-primary)}
.rdn-card.rdn-click:focus-visible,.rdn-btn:focus-visible,.rdn-input:focus-visible{outline:2px solid var(--rdn-secondary);outline-offset:2px}
.rdn-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.rdn-stack{display:flex;flex-direction:column;gap:12px}
.rdn-title{font-size:16px;font-weight:600;margin:0}
.rdn-h2{font-size:20px;font-weight:650;margin:0;letter-spacing:-.01em}
.rdn-sub{color:var(--rdn-muted);font-size:13px;margin:0}
.rdn-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:var(--rdn-muted);word-break:break-all}
.rdn-sym{font-weight:700;font-size:12px;letter-spacing:.06em;color:var(--rdn-secondary)}
.rdn-badge{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--rdn-border);background:var(--rdn-surface-2);color:var(--rdn-muted);border-radius:999px;padding:2px 9px;font-size:11px;font-weight:600}
.rdn-badge.demo{color:var(--rdn-warn);border-color:color-mix(in srgb,var(--rdn-warn) 45%,transparent)}
.rdn-badge.ok{color:var(--rdn-ok);border-color:color-mix(in srgb,var(--rdn-ok) 45%,transparent)}
.rdn-badge.bad{color:var(--rdn-bad);border-color:color-mix(in srgb,var(--rdn-bad) 45%,transparent)}
.rdn-badge.live{color:var(--rdn-secondary);border-color:color-mix(in srgb,var(--rdn-secondary) 45%,transparent)}
.rdn-kv{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;font-size:13px;margin:0}
.rdn-kv dt{color:var(--rdn-muted)}.rdn-kv dd{margin:0;text-align:right}
.rdn-btn{appearance:none;border:1px solid transparent;border-radius:calc(var(--rdn-radius) - 2px);background:var(--rdn-primary);color:#fff;font:600 14px/1 inherit;padding:11px 16px;cursor:pointer;transition:filter .15s,opacity .15s}
.rdn-btn:hover:not(:disabled){filter:brightness(1.1)}.rdn-btn:disabled{opacity:.5;cursor:not-allowed}
.rdn-btn.ghost{background:transparent;border-color:var(--rdn-border);color:var(--rdn-text)}
.rdn-btn.block{width:100%}
.rdn-input{width:100%;background:var(--rdn-bg);color:var(--rdn-text);border:1px solid var(--rdn-border);border-radius:calc(var(--rdn-radius) - 2px);padding:10px 12px;font:inherit}
.rdn-label{font-size:12px;color:var(--rdn-muted);display:block;margin-bottom:6px}
.rdn-note{font-size:12px;color:var(--rdn-muted);background:var(--rdn-surface-2);border:1px solid var(--rdn-border);border-radius:8px;padding:9px 11px}
.rdn-note.warn{border-color:color-mix(in srgb,var(--rdn-warn) 40%,transparent)}
.rdn-err{font-size:13px;color:var(--rdn-bad)}
.rdn-state{padding:28px 16px;text-align:center;color:var(--rdn-muted);font-size:14px;border:1px dashed var(--rdn-border);border-radius:var(--rdn-radius)}
.rdn-skel{height:120px;border-radius:var(--rdn-radius);background:linear-gradient(90deg,var(--rdn-surface) 0%,var(--rdn-surface-2) 50%,var(--rdn-surface) 100%);background-size:200% 100%;animation:rdn-shimmer 1.4s linear infinite}
@keyframes rdn-shimmer{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.rdn-skel{animation:none}.rdn-card.rdn-click{transition:none}}
.rdn-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.rdn-steps li{display:flex;gap:10px;align-items:flex-start;font-size:13px;color:var(--rdn-muted)}
.rdn-dot{width:18px;height:18px;border-radius:50%;border:2px solid var(--rdn-border);flex:none;margin-top:1px}
.rdn-steps li.done .rdn-dot{background:var(--rdn-ok);border-color:var(--rdn-ok)}.rdn-steps li.done{color:var(--rdn-text)}
.rdn-steps li.active .rdn-dot{border-color:var(--rdn-secondary);border-top-color:transparent;animation:rdn-spin 1s linear infinite}.rdn-steps li.active{color:var(--rdn-text)}
.rdn-steps li.fail .rdn-dot{background:var(--rdn-bad);border-color:var(--rdn-bad)}.rdn-steps li.fail{color:var(--rdn-bad)}
@keyframes rdn-spin{to{transform:rotate(360deg)}}
.rdn-table{width:100%;border-collapse:collapse;font-size:13px}
.rdn-table th{color:var(--rdn-muted);font-weight:500;text-align:left;padding:8px 10px;border-bottom:1px solid var(--rdn-border)}
.rdn-table td{padding:10px;border-bottom:1px solid var(--rdn-border);vertical-align:top}
.rdn-link{color:var(--rdn-secondary);text-decoration:none}.rdn-link:hover{text-decoration:underline}
.rdn-scroll{overflow-x:auto}
`;
