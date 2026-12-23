import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "021 Trade — Real-Time Equity Terminal",
  description:
    "Simulated real-time NSE equity trading terminal with watchlists, live prices, order ticket, holdings P&L, and price alerts.",
};

// Blocking inline script avoids theme flash before CSS paints (defaults to dark)
const themeInitScript = `
(function() {
  try {
    var raw = window.localStorage.getItem('021trade:theme');
    var theme = raw === 'light' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', theme === 'dark');
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
