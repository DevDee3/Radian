import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "src/index.ts", wallets: "src/wallets/index.ts" },
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  sourcemap: true,
  external: ["react", "react-dom", "@creit.tech/stellar-wallets-kit"],
  banner: { js: '"use client";' },
});
