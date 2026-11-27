import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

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
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased min-h-screen bg-[#F6F7FB] text-[#1A1D29]">
        {children}
      </body>
    </html>
  );
}
