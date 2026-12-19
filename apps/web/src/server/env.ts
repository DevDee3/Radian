import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  API_KEY_PEPPER: z.string().min(16, "API_KEY_PEPPER must be at least 16 chars"),
  SESSION_SECRET: z.string().min(16, "SESSION_SECRET must be at least 16 chars"),
  STELLAR_HORIZON_URL: z.string().url().default("https://horizon-testnet.stellar.org"),
  STELLAR_RPC_URL: z.string().url().default("https://soroban-testnet.stellar.org"),
  STELLAR_NETWORK_PASSPHRASE: z.string().default("Test SDF Network ; September 2015"),
  RADIAN_DEMO_ISSUER_PUBLIC: z.string().optional(),
  RADIAN_DEMO_DISTRIBUTOR_SECRET: z.string().optional(),
  RADIAN_DEMO_TREASURY_PUBLIC: z.string().optional(),
  RADIAN_REGISTRY_CONTRACT_ID: z.string().optional(),
  RADIAN_DISTRIBUTION_CONTRACT_ID: z.string().optional(),
  RADIAN_CONTRACT_ADMIN_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;

/** Validated lazily so `next build` and tests don't need every secret. */
export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error("Invalid server environment: " + parsed.error.issues.map(i => `${i.path.join(".")}: ${i.message}`).join("; "));
    }
    cached = parsed.data;
  }
  return cached;
}
export function resetEnvCache() { cached = null; }
