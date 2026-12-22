import type { Address } from "viem";

export interface MarketplaceService {
  id: string;
  name: string;
  category: "Market Data" | "LLM & Vision" | "Compute" | "FX & Anchors" | "Bitcoin L2";
  chainName: string;
  ecosystem: "Arc" | "EVM" | "Stellar" | "Stacks";
  domainLabel: string;
  pricingLabel: string;
  settlementRail: string;
  endpoint: string;
  merchantAddress: Address;
  description: string;
  liveOnArcDemo?: boolean;
}

export function getCrossChainMarketplaceCatalog(
  demoMerchantAddress: Address
): MarketplaceService[] {
  return [
    {
      id: "arc-market-brief",
      name: "Krest 2-Oracle Intelligence Brief",
      category: "Market Data",
      chainName: "Arc Testnet",
      ecosystem: "Arc",
      domainLabel: "Arc Dom 26",
      pricingLabel: "0.25 USDC / 0.20 EURC / sBTC / ETH",
      settlementRail: "Arc Native x402 · 5-Min Rate Lock",
      endpoint: "/api/paid/market-brief?currency=USDC",
      merchantAddress: demoMerchantAddress,
      description:
        "Live HTTP 402 market intelligence verified by Arc's 2-provider AggregatorV3 OracleGuard. Supports 5-minute rate-locked quotes in sBTC, ETH, SOL, EURC, and USDC settled strictly from yield.",
      liveOnArcDemo: true,
    },
    {
      id: "base-x402-inference",
      name: "Base x402 Frontier LLM & Vision Router",
      category: "LLM & Vision",
      chainName: "Base Sepolia",
      ecosystem: "EVM",
      domainLabel: "CCTP V2 · Dom 6",
      pricingLabel: "0.15 USDC / 1k tokens",
      settlementRail: "Arc AgentVault → CCTP V2 Fast Transfer",
      endpoint: "https://x402.base.example/v1/inference",
      merchantAddress: "0xB45E000000000000000000000000000000000402",
      description:
        "Pay-per-token inference & multimodal vision endpoints on Base. Keep 100% of principal earning yield in Morpho V2 on Arc while settling invoices cross-chain via CCTP V2.",
    },
    {
      id: "arb-gpu-compute",
      name: "Arbitrum Burst GPU & Orderbook API",
      category: "Compute",
      chainName: "Arbitrum Sepolia",
      ecosystem: "EVM",
      domainLabel: "CCTP V2 · Dom 3",
      pricingLabel: "0.40 USDC / job",
      settlementRail: "Arc AgentVault → CCTP V2 Fast Transfer",
      endpoint: "https://x402.arb.example/v1/gpu-jobs",
      merchantAddress: "0xA4B1000000000000000000000000000000000402",
      description:
        "On-demand GPU inference jobs and low-latency DEX liquidity feeds on Arbitrum, gated by Krest per-tx and 24h on-chain spending caps.",
    },
    {
      id: "stellar-anchor-fx",
      name: "Stellar Soroban Stablecoin Liquidity & FX",
      category: "FX & Anchors",
      chainName: "Stellar Testnet",
      ecosystem: "Stellar",
      domainLabel: "CCTP V2 · Dom 27",
      pricingLabel: "0.20 EURC / 0.25 USDC",
      settlementRail: "Arc AgentVault → CCTP V2 Domain 27 (SAC)",
      endpoint: "https://x402.stellar.example/v1/anchor-fx",
      merchantAddress: "0x57E11A4000000000000000000000000000000027",
      description:
        "Soroban x402 APIs and Circle stablecoin settlement on Stellar. Dispatches native USDC from Arc via Circle CCTP V2 Domain 27 (CctpForwarder).",
    },
    {
      id: "stacks-sbtc-mempool",
      name: "Stacks sBTC & Bitcoin Mempool Intel",
      category: "Bitcoin L2",
      chainName: "Stacks Testnet",
      ecosystem: "Stacks",
      domainLabel: "xReserve · Dom 10003",
      pricingLabel: "0.00001 sBTC → USDC / USDCx",
      settlementRail: "Arc OracleGuard BTC/USD + Circle xReserve",
      endpoint: "/api/paid/market-brief?pricedIn=SBTC&currency=USDC",
      merchantAddress: demoMerchantAddress,
      description:
        "Bitcoin L2 & sBTC-denominated AI APIs. Live BTC/USD 2-oracle FX converts sBTC invoices to Arc USDC automatically and bridges via Circle xReserve (USDCx SIP-010).",
      liveOnArcDemo: true,
    },
    {
      id: "eth-risk-feed",
      name: "Ethereum Institutional Risk & Compliance",
      category: "Market Data",
      chainName: "Ethereum Sepolia",
      ecosystem: "EVM",
      domainLabel: "CCTP V2 · Dom 0",
      pricingLabel: "0.50 USDC / report",
      settlementRail: "Arc AgentVault → CCTP V2 Fast Transfer",
      endpoint: "https://x402.eth.example/v1/risk-audit",
      merchantAddress: "0xE740000000000000000000000000000000000402",
      description:
        "KYT screening, smart-contract audit telemetry, and institutional treasury attestation reports priced in USDC or EURC.",
    },
  ];
}
