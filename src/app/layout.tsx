import "./globals.css";
import type { ReactNode } from "react";
import { AppShell } from "../components/layout/AppShell.tsx";

export const metadata = {
  title: "Hermes Short-Term Hedge Quant System",
  description: "Local research, backtesting, paper simulation, and safety-audited hedge quant system."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
