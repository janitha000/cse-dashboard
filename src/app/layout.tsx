import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CSE Portfolio Overview",
  description:
    "Read-only at-a-glance CSE portfolio overview focused on monthly portfolio growth, realized gains, and dividends.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased min-h-screen bg-[#F6F7FB] text-[#1A1D29]">
        {children}
      </body>
    </html>
  );
}
