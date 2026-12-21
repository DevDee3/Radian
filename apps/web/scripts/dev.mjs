import process from "node:process";

process.loadEnvFile("../../.env.local");
await import("../node_modules/next/dist/bin/next");
