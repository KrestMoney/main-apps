import type { Metadata } from "next";
import "./globals.css";
import { CustomCursor } from "@/components/interactions/CustomCursor";
import { BackToTopButton } from "@/components/interactions/BackToTopButton";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Krest — Autonomous Agent Treasury & x402 Firewall on Arc",
  description:
    "Yield-backed Arc smart vault with Circle Earn · Morpho V2 auto-yield, JIT harvesting, cross-chain CCTP V2 settlement, 2-provider oracle guards, EIP-712 guardian principal protection, and live x402/MPP checkout.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-canvas text-ink antialiased selection:bg-accent selection:text-white">
        <CustomCursor />
        <div className="flex-1">{children}</div>
        <Footer />
        <BackToTopButton />
      </body>
    </html>
  );
}
