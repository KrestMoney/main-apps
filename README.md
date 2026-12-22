# Krest on Arc

**Give your AI agent a budget, not your keys.**

Krest makes **Circle's Arc** (`Chain ID 5042002`, native **USDC** gas, sub-second deterministic finality) the single yield-bearing home treasury for autonomous AI agents:

- **Locked Principal → Live ERC-4626 Auto-Yield:** Deposited USDC automatically supplies into **Circle Earn · Morpho Vault V2** (and EURC into its ERC-4626 strategy pool). Principal stays mathematically untouchable by AI agent keys.
- **True Perpetual Agents (Just-in-Time Auto-Harvest):** `AgentVault` automatically harvests accrued ERC-4626 yield into `spendableYield` inside `executeAgentPayment()` whenever liquid yield runs low — plus permissionless `harvestStrategyYieldFor(owner, token)` for keepers.
- **Cross-Chain Arc Treasury Hub (CCTP V2 + xReserve):** Inbound USDC arrives from Base, Ethereum, Arbitrum, or Optimism via **Circle CCTP V2 (`KrestCctpReceiver`)** and lands straight into Morpho V2 in one transaction. Outbound `executeCrossChainAgentPayment()` dispatches policy-guarded native USDC across EVM chains and **Stellar (`CCTP V2 Domain 27`)**, with **Stacks (`Circle xReserve Domain 10003`, `USDCx`)** and `sBTC` FX support built into the SDK & AI Marketplace.
- **Cross-Chain AI Marketplace & 1-Click Allowlist:** Browse verified x402 / MPP AI services across Arc, EVM, Stellar, and Stacks and toggle merchants into your agent's on-chain allowlist with one click.
- **Live Prompt-Injection Simulator & MCP Agent Chat (`/demo`):** Chat with a live AI agent connected to real Krest MCP tools on Arc Testnet — run legitimate `USDC`, `EURC`, `sBTC`, `ETH`, or `SOL` 5-minute rate-locked x402 purchases or attempt prompt-injection attacks and watch `AgentVault` revert on-chain (`#9 MerchantNotAllowed`, `#10 ExceedsPerTxLimit`, `#13 OracleCheckFailed`, `#14 InsufficientSpendableYield`).
- **Institutional Standards:** 2-provider `AggregatorV3` **OracleGuard** medianizer (`minSources = 2`), **Circle StableFX RFQ** quote engine (with transparent `OracleGuard` fallback), **ERC-8004-style On-Chain Agent Reputation Passport** (`getAgentPassport`), **EIP-712 Guardian Principal Guard**, and structured **`KrestInvoiceMemo`** hashes on every receipt.

> **Repositories:** [Main Apps & SDK](https://github.com/KrestMoney/main-apps) · [Smart Contracts](https://github.com/KrestMoney/contracts) · [Design System](https://github.com/KrestMoney/designs)

---

## Live Arc Testnet Verification (`Chain ID 5042002`)

Click any contract or transaction below to verify directly on **ArcScan (Testnet)**:

| Component | Live Arc Testnet Link |
| :--- | :--- |
| **`AgentVault` v2** (multi-user, ERC-4626 + JIT auto-harvest, CCTP V2 outbound, ERC-8004 Passport, EIP-712 Guardian Guard) | [`0x2d0f72…178c`](https://testnet.arcscan.app/address/0x2d0f721D7fB256304C25b87E26f86dF8fded178c) |
| **Circle Earn · Morpho Vault V2** (live ERC-4626 USDC yield pool) | [`0xAabbeF…E88`](https://testnet.arcscan.app/address/0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88) |
| **EURC ERC-4626 Yield Strategy** | [`0x8F62e7…663c`](https://testnet.arcscan.app/address/0x8F62e7f0429F40a20EBE891f7d1233f55DFD663c) |
| **`KrestCctpReceiver`** (atomic Circle CCTP V2 Domain 26 → `AgentVault` auto-yield) | [`0x49f015…ABb5`](https://testnet.arcscan.app/address/0x49f015BCb0aB5BdB8Ef3cfB4BF4C19e0eAa6ABb5) |
| **`OracleGuard`** (2-provider `AggregatorV3` medianizer, `minSources = 2`) | [`0xADF6d7…73C8`](https://testnet.arcscan.app/address/0xADF6d71632145F8904c678159E2a161D46A573C8) |
| **Native Arc USDC / EURC** | [`0x3600…0000`](https://testnet.arcscan.app/address/0x3600000000000000000000000000000000000000) · [`0x89B5…D72a`](https://testnet.arcscan.app/address/0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a) |
| **Live 10 USDC Principal Auto-Deployed into Morpho Vault V2** | [`0x05b7d9…e0cb`](https://testnet.arcscan.app/tx/0x05b7d905051190d69245fd3e586e05d37de05b91a6ae16bf50fe8783fffde0cb) |
| **Live 4 USDC Funded into Spendable Yield Agent Pool** | [`0xe7db6c…4d75`](https://testnet.arcscan.app/tx/0xe7db6ce1e747fe93e49e991f032310f1f9ffb85c41d54104e64683898afd4d75) |

---

## Architecture

```text
User Wallet (MetaMask / Rabby / Local Arc Testnet Wallet)
   │  ├── Direct on Arc (USDC / EURC)
   │  └── Cross-Chain EVM via Circle CCTP V2 (Base / Eth / Arb / OP Sepolia → Domain 26)
   │        └── KrestCctpReceiver.relayAndDeposit() ──▶ Atomic Mint + Auto-Yield Deposit
   │
   ├── Deposit Locked Principal ──▶ AgentVault (Solidity) ──▶ Circle Earn · Morpho Vault V2 (USDC)
   │                                    │  ▲                  & EURC ERC-4626 Strategy
   │   Withdraw Principal ◀─────────────┘  │ JIT Auto-Harvest (inside executeAgentPayment)
   │   (optional EIP-712 Guardian Guard)   │ + permissionless harvestStrategyYieldFor()
   │                                       ▼
   └── Issue Scoped Agent Key ──▶ AI Agent (krest-arc-pay viem SDK / CLI / krest-mcp)
       + ERC-8004 Passport                 │
                                           ├── 1. Hits paid API ──▶ HTTP 402 (5-min rate-locked USDC / EURC / sBTC / ETH / SOL)
                                           ├── 2. Calls AgentVault.executeAgentPayment()
                                           │      or executeCrossChainAgentPayment() (CCTP V2 → EVM / Stellar Dom 27)
                                           │        ├── Checks per-tx, 24h cap, merchant & token allowlist
                                           │        ├── Queries OracleGuard (minSources = 2, max spread 250 bps)
                                           │        └── JIT-harvests accrued Morpho V2 yield if needed
                                           └── 3. Sends tx proof ──▶ HTTP 200 unlocked API + KrestInvoiceMemo receipt
```

---

## Workspace Layout

- **`contracts/`** — Foundry Solidity suite (`solc 0.8.24`, **26 tests** — also published standalone at [KrestMoney/contracts](https://github.com/KrestMoney/contracts)):
  - `src/AgentVault.sol` — Multi-user isolated treasuries, ERC-4626 auto-yield + JIT auto-harvest + permissionless keeper harvest, outbound CCTP V2 cross-chain payments (`executeCrossChainAgentPayment`), per-agent spending firewall, ERC-8004-style `getAgentPassport()`, `KrestInvoiceMemo` events, and hybrid EIP-712 Guardian Principal Guard.
  - `src/KrestCctpReceiver.sol` — Atomic Circle CCTP V2 receiver (`MessageTransmitterV2.receiveMessage` → `AgentVault.depositFor` → Morpho V2).
  - `src/OracleGuard.sol` — Reusable `AggregatorV3` multi-provider medianizer and deviation circuit breaker (`minSources = 2`, 8-decimal canonical USD normalization).
  - `src/ArcYieldStrategy.sol` — Standard ERC-4626 tokenized yield strategy vault.
  - `src/KrestPriceFeed.sol` — Standard `AggregatorV3Interface` price feed.
- **`packages/agent-pay/`** — `krest-arc-pay` TypeScript SDK (`viem`), Circle CCTP V2 + Stellar Domain `27` + Stacks xReserve Domain `10003` helpers, EIP-712 Guardian helpers, `agentFetch()` HTTP 402 client, `krest-pay` CLI, and `krest-mcp` stdio MCP server (**10 Vitest tests**).
- **`apps/web/`** — Next.js 15 Apple/Google-inspired flat Titanium Orange web app:
  - `/` — **My Treasury**: Multi-user treasury cockpit, Morpho V2 auto-yield, CCTP V2 cross-chain funding, **Cross-Chain AI Marketplace & 1-Click Allowlist**, ERC-8004 Agent Passports, EIP-712 Guardian Lock, Receipts, and 2-Provider Oracle Consensus.
  - `/demo` — **1-Click Live Judge Sandbox**: 5 real on-chain Arc scenarios, **Live Prompt-Injection Simulator & Autonomous AI Agent Chat**, **5-Min Rate-Locked Crypto (`sBTC`/`ETH`/`SOL`) & Circle Stablecoin (`USDC`/`EURC`) StableFX Quote Engine**, live oracle sync, and public x402 receipts ledger.
  - `/api/paid/market-brief`, `/api/fx/quote`, `/api/agent/chat`, `/api/agent/run`, `/api/oracle/sync`, `/api/state`, `/api/vault/action`.

---

## Quick Start

### 1. Configure Environment
```powershell
Copy-Item .env.example .env
```
*(Pre-configured with live Arc Testnet RPC `https://rpc.testnet.arc.io` and deployed contract addresses. Optional keys: `GEMINI_API_KEY` for Gemini-powered `/demo` chat classification and `CIRCLE_STABLEFX_API_KEY` for live Circle StableFX Sandbox RFQ quotes.)*

### 2. Install & Run
```powershell
npm install
npm run dev
```
Open **http://localhost:3000** (`My Treasury`) or **http://localhost:3000/demo** (`1-Click Sandbox`).

### 3. Run All Tests & Build
```powershell
forge test -vv --root contracts   # 26 Foundry Solidity tests
npm test                          # 10 Vitest SDK, CCTP, Passport, EIP-712 & MCP tests
npm run build                     # Production build (SDK + Next.js)
```

---

## Connect Any AI Agent via MCP (`krest-mcp`)

See [`AGENTS.md`](./AGENTS.md) for the ready-to-paste `mcp.json` configuration and exposed MCP tools (`krest_treasury_status`, `krest_oracle_prices`, `krest_x402_pay`, `krest_recent_receipts`).
