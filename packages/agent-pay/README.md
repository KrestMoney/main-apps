# `krest-arc-pay`

**Autonomous AI agent treasury SDK, HTTP `402` (x402 / MPP) client, Circle CCTP V2 helpers, EIP-712 Guardian Principal Guard, CLI, and MCP server for Circle's Arc.**

> **Live App:** https://krest-main.vercel.app  
> **Web App & SDK Repo:** https://github.com/KrestMoney/main-apps  
> **Smart Contracts Repo:** https://github.com/KrestMoney/contracts

## Install

```bash
npm install krest-arc-pay viem
```

## Quick Start — Autonomous HTTP `402` Checkout (`agentFetch`)

```ts
import { KrestVaultClient, loadKrestConfig, agentFetch } from "krest-arc-pay";

const client = new KrestVaultClient(loadKrestConfig(process.env));

// Handles HTTP 402 -> settles on Arc AgentVault strictly from spendable yield
// (with JIT auto-harvest & 2-provider OracleGuard check) -> returns HTTP 200 payload
const result = await agentFetch(
  "https://krest-main.vercel.app/api/paid/market-brief?pricedIn=SBTC&currency=USDC",
  {
    client,
    agentPrivateKey: process.env.KREST_AGENT_PRIVATE_KEY!,
  }
);

console.log(result.payment?.explorerUrl);
console.log(result.body);
```

## Features

- **`KrestVaultClient` (`viem`)** — Read/write multi-user `AgentVault` v2 balances, ERC-4626 Morpho V2 positions, JIT & permissionless `harvestStrategyYieldFor`, outbound CCTP V2 `executeCrossChainAgentPayment`, ERC-8004-style `getAgentPassport`, and 2-provider `OracleGuard` prices.
- **Cross-Chain Rails (`CCTP V2` + `xReserve`)** — Arc Domain `26`, Base (`6`), Arbitrum (`3`), Ethereum (`0`), OP (`2`), Stellar (`27`), and Stacks xReserve (`10003`) domain registry + Circle Iris V2 attestation helper.
- **EIP-712 Guardian Principal Guard** — `generateGuardianKeypair`, `signGuardianWithdrawal`, and `signGuardianDisable`.
- **CLI (`krest-pay`)** — Inspect any Arc treasury (`npx krest-pay status`) or pay any x402 API (`npx krest-pay pay <url>`).
- **MCP Server (`krest-mcp`)** — Stdio Model Context Protocol server exposing `krest_treasury_status`, `krest_oracle_prices`, `krest_x402_pay`, and `krest_recent_receipts` to Claude, Cursor, Windsurf, and Antigravity:

```json
{
  "mcpServers": {
    "krest": {
      "command": "npx",
      "args": ["-y", "-p", "krest-arc-pay", "krest-mcp"]
    }
  }
}
```

## License

MIT
