import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...i: ClassValue[]) => twMerge(clsx(i));

export const shortHash = (h: string, a = 8, b = 6) => (h.length > a + b + 1 ? `${h.slice(0, a)}…${h.slice(-b)}` : h);
export const explorerTx = (h: string) => `https://stellar.expert/explorer/testnet/tx/${h}`;
export const explorerContract = (id: string) => `https://stellar.expert/explorer/testnet/contract/${id}`;
export const fmtDate = (s: string | Date) => new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
export const payLabel = (a: string) => (a === "native" ? "XLM" : a.split(":")[0]);
