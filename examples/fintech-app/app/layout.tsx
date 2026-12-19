import type { ReactNode } from "react";

export const metadata = { title: "Northwind Wallet (Radian integration example)" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f6f7f9", color: "#101828" }}>{children}</body>
    </html>
  );
}
