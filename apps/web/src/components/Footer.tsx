"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

export function Footer() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const syncTheme = () => {
      setDark(document.documentElement.getAttribute("data-theme") === "dark");
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  return (
    <footer className="px-4 sm:px-6 lg:px-8 pt-10 pb-10">
      <div className="max-w-7xl mx-auto rounded-[28px] krest-surface p-6 sm:p-8 lg:p-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" className="inline-flex items-center">
              <img
                src={
                  dark
                    ? "/brand/logos/krest-lockup-dark.svg"
                    : "/brand/logos/krest-lockup-light.svg"
                }
                alt="Krest"
                className="h-7 w-auto"
              />
            </Link>
            <p className="text-xs sm:text-sm text-muted leading-relaxed max-w-md">
              Autonomous AI agent smart treasury and x402 payment firewall built
              natively for Circle&apos;s Arc. Locked principal earns yield in
              Circle Earn · Morpho Vault V2 while agents spend strictly from
              yield under 2-oracle guardrails.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary text-[11px] font-mono text-muted">
              <span className="w-2 h-2 rounded-full bg-settled" />
              <span>Arc Testnet · Chain ID 5042002 · Native USDC Gas</span>
            </div>
          </div>

          {/* Product Column */}
          <div className="md:col-span-2 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Product
            </div>
            <ul className="space-y-2 text-xs text-ink">
              <li>
                <Link href="/" className="hover:text-accent transition-colors">
                  My Treasury
                </Link>
              </li>
              <li>
                <Link href="/demo" className="hover:text-accent transition-colors">
                  1-Click Sandbox
                </Link>
              </li>
              <li>
                <a
                  href="https://faucet.circle.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-accent transition-colors"
                >
                  Circle Testnet Faucet ↗
                </a>
              </li>
              <li>
                <a
                  href="https://testnet.arcscan.app"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-accent transition-colors"
                >
                  ArcScan Explorer ↗
                </a>
              </li>
            </ul>
          </div>

          {/* Architecture Column */}
          <div className="md:col-span-3 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Rails &amp; Standards
            </div>
            <ul className="space-y-2 text-xs text-muted">
              <li>Circle Earn · Morpho V2 (ERC-4626)</li>
              <li>Circle CCTP V2 (EVM + Stellar Dom 27)</li>
              <li>Circle xReserve (Stacks Dom 10003)</li>
              <li>2-Provider OracleGuard &amp; StableFX RFQ</li>
              <li>ERC-8004 Passport &amp; EIP-712 Guardian</li>
            </ul>
          </div>

          {/* Developers Column */}
          <div className="md:col-span-2 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Open Source
            </div>
            <ul className="space-y-2 text-xs text-ink">
              <li>
                <a
                  href="https://github.com/KrestMoney/main-apps"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-accent transition-colors"
                >
                  Web App &amp; SDK ↗
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/KrestMoney/contracts"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-accent transition-colors"
                >
                  Smart Contracts ↗
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/KrestMoney/designs"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-accent transition-colors"
                >
                  Design System ↗
                </a>
              </li>
              <li>
                <a
                  href="https://testnet.arcscan.app/address/0x2d0f721D7fB256304C25b87E26f86dF8fded178c"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-accent transition-colors"
                >
                  AgentVault v2 ↗
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal & Protocol Strip */}
        <div className="pt-5 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[11px] text-muted">
          <div>
            © {new Date().getFullYear()} Krest Money. Non-custodial smart
            treasury built for Circle&apos;s Arc.
          </div>
          <div className="font-mono flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>x402 / MPP</span>
            <span>·</span>
            <span>krest-mcp</span>
            <span>·</span>
            <span>JIT Auto-Harvest</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
