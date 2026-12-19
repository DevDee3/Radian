import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Radian: the distribution layer for tokenized assets", template: "%s · Radian" },
  description: "One integration to connect financial applications with tokenized assets on Stellar. Discover, integrate and distribute through a unified infrastructure layer.",
};
export const viewport: Viewport = { themeColor: "#080D18", colorScheme: "dark" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
