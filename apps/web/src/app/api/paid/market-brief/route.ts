import { NextRequest, NextResponse } from "next/server";
import {
  buildWwwAuthenticateHeader,
  decodeProof,
  encodeChallenge,
  format8DecPriceToUsd,
  formatTokenUnits,
  getArcScanTxUrl,
  type X402Challenge,
} from "krest-arc-pay";
import { getRedeemedTxSet, getServerKrestContext } from "@/lib/server-krest";

export const dynamic = "force-dynamic";

const QUOTE_LOCK_SECS = 300; // 5-minute rate-locked quote window

async function fetchDualCryptoSpotUsd(
  coinbasePair: string,
  krakenPair: string,
  fallbackUsd: number
): Promise<{ rate: number; sources: number; live: boolean }> {
  const prices: number[] = [];
  try {
    const res = await fetch(`https://api.coinbase.com/v2/prices/${coinbasePair}/spot`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { data?: { amount?: string } };
      const v = Number(data.data?.amount);
      if (Number.isFinite(v) && v > 0) prices.push(v);
    }
  } catch {
    // continue to secondary source
  }

  try {
    const res = await fetch(
      `https://api.kraken.com/0/public/Ticker?pair=${encodeURIComponent(krakenPair)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const data = (await res.json()) as { result?: Record<string, { c?: string[] }> };
      const first = Object.values(data.result ?? {})[0];
      const v = Number(first?.c?.[0]);
      if (Number.isFinite(v) && v > 0) prices.push(v);
    }
  } catch {
    // fallback if needed
  }

  if (prices.length === 2) {
    return { rate: (prices[0] + prices[1]) / 2, sources: 2, live: true };
  }
  if (prices.length === 1) {
    return { rate: prices[0], sources: 1, live: true };
  }
  return { rate: fallbackUsd, sources: 0, live: false };
}

export async function GET(req: NextRequest) {
  try {
    const { config, client } = getServerKrestContext();
    const currencyParam = (req.nextUrl.searchParams.get("currency") ?? "USDC").toUpperCase();
    const pricedInParam = (req.nextUrl.searchParams.get("pricedIn") ?? "").toUpperCase();
    const isUsdc = currencyParam !== "EURC";
    const isSbtcPriced = pricedInParam === "SBTC" || pricedInParam === "BTC";

    const assetSymbol = isUsdc ? "USDC" : "EURC";
    const tokenAddress = isUsdc ? config.usdcAddress : config.eurcAddress;

    const nowUnix = Math.floor(Date.now() / 1000);
    const quoteExpiresAtUnix = nowUnix + QUOTE_LOCK_SECS;

    let priceUnits = isUsdc ? 250_000n : 200_000n; // default: 0.25 USDC or 0.20 EURC
    let pricingMeta: {
      pricedIn: string;
      pricedAmount: string;
      fxRateUsd: string;
      settlementCurrency: string;
      quotedSettlementAmount: string;
      quoteLockedAtUnix: number;
      quoteExpiresAtUnix: number;
      quoteExpirySecs: number;
    } | null = null;

    if (isSbtcPriced) {
      // API priced at 0.00001 sBTC (1,000 sats) -> 5-min rate-locked via 2/2 OracleGuard BTC/USD
      const [btcGuarded, settleGuarded] = await Promise.all([
        client.getGuardedPrice("BTC"),
        client.getGuardedPrice(assetSymbol),
      ]);
      const btcPrice8Dec = BigInt(btcGuarded.price);
      const settlePrice8Dec = BigInt(settleGuarded.price);
      priceUnits = (btcPrice8Dec * 10n) / settlePrice8Dec;
      if (priceUnits <= 0n) priceUnits = 250_000n;
      pricingMeta = {
        pricedIn: "sBTC",
        pricedAmount: "0.00001 sBTC",
        fxRateUsd: `$${format8DecPriceToUsd(btcGuarded.price)} / BTC (2/2 OracleGuard)`,
        settlementCurrency: assetSymbol,
        quotedSettlementAmount: `${formatTokenUnits(priceUnits, 6)} ${assetSymbol}`,
        quoteLockedAtUnix: nowUnix,
        quoteExpiresAtUnix,
        quoteExpirySecs: QUOTE_LOCK_SECS,
      };
    } else if (pricedInParam === "EURC") {
      // API priced at 0.20 EURC -> 5-min rate-locked via 2/2 OracleGuard EURC/USD -> USDC or EURC
      const [eurcGuarded, settleGuarded] = await Promise.all([
        client.getGuardedPrice("EURC"),
        client.getGuardedPrice(assetSymbol),
      ]);
      const eurcPrice8Dec = BigInt(eurcGuarded.price);
      const settlePrice8Dec = BigInt(settleGuarded.price);
      priceUnits = (200_000n * eurcPrice8Dec) / settlePrice8Dec;
      if (priceUnits <= 0n) priceUnits = 200_000n;
      pricingMeta = {
        pricedIn: "EURC",
        pricedAmount: "0.20 EURC",
        fxRateUsd: `$${format8DecPriceToUsd(eurcGuarded.price)} / EURC (2/2 OracleGuard)`,
        settlementCurrency: assetSymbol,
        quotedSettlementAmount: `${formatTokenUnits(priceUnits, 6)} ${assetSymbol}`,
        quoteLockedAtUnix: nowUnix,
        quoteExpiresAtUnix,
        quoteExpirySecs: QUOTE_LOCK_SECS,
      };
    } else if (pricedInParam === "ETH") {
      // API priced at 0.0001 ETH -> 5-min rate-locked via dual spot + 2/2 OracleGuard settlement rail
      const [ethSpot, settleGuarded] = await Promise.all([
        fetchDualCryptoSpotUsd("ETH-USD", "ETHUSD", 2500),
        client.getGuardedPrice(assetSymbol),
      ]);
      const settleUsd = Number(settleGuarded.price) / 1e8;
      const units = Math.max(10_000, Math.round(((0.0001 * ethSpot.rate) / settleUsd) * 1e6));
      priceUnits = BigInt(units);
      pricingMeta = {
        pricedIn: "ETH",
        pricedAmount: "0.0001 ETH",
        fxRateUsd: `$${ethSpot.rate.toFixed(2)} / ETH (${ethSpot.sources}/2 Live Spot + OracleGuard)`,
        settlementCurrency: assetSymbol,
        quotedSettlementAmount: `${formatTokenUnits(priceUnits, 6)} ${assetSymbol}`,
        quoteLockedAtUnix: nowUnix,
        quoteExpiresAtUnix,
        quoteExpirySecs: QUOTE_LOCK_SECS,
      };
    } else if (pricedInParam === "SOL") {
      // API priced at 0.002 SOL -> 5-min rate-locked via dual spot + 2/2 OracleGuard settlement rail
      const [solSpot, settleGuarded] = await Promise.all([
        fetchDualCryptoSpotUsd("SOL-USD", "SOLUSD", 150),
        client.getGuardedPrice(assetSymbol),
      ]);
      const settleUsd = Number(settleGuarded.price) / 1e8;
      const units = Math.max(10_000, Math.round(((0.002 * solSpot.rate) / settleUsd) * 1e6));
      priceUnits = BigInt(units);
      pricingMeta = {
        pricedIn: "SOL",
        pricedAmount: "0.002 SOL",
        fxRateUsd: `$${solSpot.rate.toFixed(2)} / SOL (${solSpot.sources}/2 Live Spot + OracleGuard)`,
        settlementCurrency: assetSymbol,
        quotedSettlementAmount: `${formatTokenUnits(priceUnits, 6)} ${assetSymbol}`,
        quoteLockedAtUnix: nowUnix,
        quoteExpiresAtUnix,
        quoteExpirySecs: QUOTE_LOCK_SECS,
      };
    }

    const refPrefix = pricingMeta ? pricingMeta.pricedIn.toLowerCase() : isUsdc ? "usdc" : "eurc";
    const paymentRef = `${refPrefix}_${Date.now().toString(36).slice(-4)}`;

    const challenge: X402Challenge = {
      protocol: "x402/arc-evm",
      network: config.network,
      chainId: config.chainId,
      vaultAddress: config.agentVaultAddress,
      merchant: config.demoMerchantAddress,
      token: tokenAddress,
      assetSymbol,
      assetDecimals: 6,
      amountUnits: priceUnits.toString(),
      oracleAssetSymbol: assetSymbol,
      paymentRef,
      resource: pricingMeta
        ? `/api/paid/market-brief?pricedIn=${pricedInParam}&currency=${assetSymbol}`
        : `/api/paid/market-brief?currency=${assetSymbol}`,
      expiresAtUnix: quoteExpiresAtUnix,
    };

    const rawProofHeader =
      req.headers.get("x-payment") ??
      req.headers.get("authorization")?.replace(/^MPP\s+/i, "");

    if (!rawProofHeader) {
      const encodedChallenge = encodeChallenge(challenge);
      return NextResponse.json(
        {
          error: "Payment Required",
          protocol: challenge.protocol,
          message: pricingMeta
            ? `API priced at ${pricingMeta.pricedAmount} (${pricingMeta.fxRateUsd}). Rate locked for 5 mins — settle ${pricingMeta.quotedSettlementAmount} via Krest AgentVault on Arc and resubmit with X-Payment header.`
            : `Rate locked for 5 mins — settle ${formatTokenUnits(priceUnits, 6)} ${assetSymbol} via Krest AgentVault on Arc (2-provider OracleGuard consensus) and resubmit with X-Payment header.`,
          pricing: pricingMeta,
          challenge,
        },
        {
          status: 402,
          headers: {
            "Cache-Control": "no-store",
            "X-Payment-Required": encodedChallenge,
            "WWW-Authenticate": buildWwwAuthenticateHeader(challenge),
          },
        }
      );
    }

    const proof = decodeProof(rawProofHeader);
    const redeemed = getRedeemedTxSet();
    if (redeemed.has(proof.txHash)) {
      return NextResponse.json(
        { error: `Payment proof ${proof.txHash} has already been redeemed.` },
        { status: 409 }
      );
    }

    // Allow a 1% spot tick tolerance within the 5-minute quote lock window
    const minAcceptedAmount = pricingMeta ? (priceUnits * 99n) / 100n : priceUnits;

    const verifiedReceipt = await client.verifyAgentPaymentTx(proof.txHash, {
      merchant: config.demoMerchantAddress,
      token: tokenAddress,
      minAmount: minAcceptedAmount,
    });

    if (nowUnix - verifiedReceipt.timestamp > QUOTE_LOCK_SECS) {
      return NextResponse.json(
        { error: "Quote expired: settlement proof exceeded the 5-minute (300s) rate-lock window." },
        { status: 410 }
      );
    }

    redeemed.add(proof.txHash);

    const [usdcGuarded, eurcGuarded, btcGuarded] = await Promise.all([
      client.getGuardedPrice("USDC"),
      client.getGuardedPrice("EURC"),
      client.getGuardedPrice("BTC"),
    ]);

    return NextResponse.json({
      unlocked: true,
      resource: challenge.resource,
      pricing: pricingMeta,
      settledBy: {
        txHash: proof.txHash,
        explorerUrl: getArcScanTxUrl(config.explorerUrl, proof.txHash),
        paymentId: verifiedReceipt.payment_id,
        assetSymbol,
        paidAmount: `${formatTokenUnits(verifiedReceipt.amount, 6)} ${assetSymbol}`,
        oraclePriceUsdAtSettlement: format8DecPriceToUsd(verifiedReceipt.oracle_price_8dec),
        agent: verifiedReceipt.agent,
        merchant: verifiedReceipt.merchant,
      },
      intelligenceBrief: {
        generatedAt: new Date().toISOString(),
        network: config.network,
        chainId: config.chainId,
        oracleGuardAddress: config.oracleGuardAddress,
        consensusQuorum: "2/2 Live Providers (Arc OracleGuard)",
        feeds: {
          USDC_USD: {
            price: format8DecPriceToUsd(usdcGuarded.price),
            sources: usdcGuarded.sources_used,
            spreadBps: usdcGuarded.spread_bps,
          },
          EURC_USD: {
            price: format8DecPriceToUsd(eurcGuarded.price),
            sources: eurcGuarded.sources_used,
            spreadBps: eurcGuarded.spread_bps,
          },
          BTC_USD: {
            price: format8DecPriceToUsd(btcGuarded.price),
            sources: btcGuarded.sources_used,
            spreadBps: btcGuarded.spread_bps,
          },
        },
        summary: `Live 2-provider Arc oracle intelligence settled autonomously in ${assetSymbol} via Krest AgentVault receipt #${verifiedReceipt.payment_id}.`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
