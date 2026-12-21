import { NextRequest, NextResponse } from "next/server";
import { getServerKrestContext } from "@/lib/server-krest";

export const dynamic = "force-dynamic";

type SourceUnit = "USDC" | "EURC" | "EUR" | "GBP" | "NGN" | "SBTC";
type TargetUnit = "USDC" | "EURC";

const SUPPORTED_FROM = new Set<SourceUnit>(["USDC", "EURC", "EUR", "GBP", "NGN", "SBTC"]);
const SUPPORTED_TO = new Set<TargetUnit>(["USDC", "EURC"]);

async function fetchCoinbaseSpot(pair: string, fallback: number): Promise<{ rate: number; live: boolean }> {
  try {
    const res = await fetch(`https://api.coinbase.com/v2/prices/${pair}/spot`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { data?: { amount?: string } };
      const val = Number(data.data?.amount);
      if (Number.isFinite(val) && val > 0) return { rate: val, live: true };
    }
  } catch {
    // fallback below
  }
  return { rate: fallback, live: false };
}

async function quoteFx(from: SourceUnit, to: TargetUnit, amount: number) {
  const { client } = getServerKrestContext();

  // 1. Institutional Circle StableFX Sandbox RFQ for USDC <-> EURC when API key is configured
  const stableFxKey = process.env.CIRCLE_STABLEFX_API_KEY?.trim();
  const isStableFxPair =
    (from === "USDC" && to === "EURC") || ((from === "EURC" || from === "EUR") && to === "USDC");

  if (stableFxKey && isStableFxPair) {
    try {
      const rfqFrom = from === "EUR" ? "EURC" : from;
      const res = await fetch("https://api-sandbox.circle.com/v1/exchange/stablefx/quotes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${stableFxKey}`,
        },
        body: JSON.stringify({
          from: { currency: rfqFrom, amount: amount.toFixed(2) },
          to: { currency: to },
          tenor: "instant",
        }),
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          id?: string;
          rate?: string;
          expiry?: string;
          from?: { currency: string; amount: string };
          to?: { currency: string; amount: string };
        };
        if (data.to?.amount) {
          return {
            provider: "circle-stablefx-sandbox" as const,
            stablefxConfigured: true,
            quoteId: data.id ?? null,
            expiresAt: data.expiry ?? null,
            from,
            to,
            inputAmount: amount,
            outputAmount: Number(data.to.amount),
            rate: Number(data.rate ?? Number(data.to.amount) / amount),
            oracleSources: 2,
            spreadBps: 0,
            note: "Live institutional RFQ quote from Circle StableFX Sandbox (FxEscrow PvP).",
          };
        }
      }
    } catch {
      // Fall through cleanly to Arc OracleGuard consensus
    }
  }

  // 2. Live 2-provider Arc OracleGuard consensus (+ Coinbase Spot FX for GBP/NGN)
  const [usdcPrice, eurcPrice, btcPrice] = await Promise.all([
    client.getGuardedPrice("USDC"),
    client.getGuardedPrice("EURC"),
    client.getGuardedPrice("BTC"),
  ]);

  const toUsd = to === "USDC" ? Number(usdcPrice.price) / 1e8 : Number(eurcPrice.price) / 1e8;
  let fromUsd = 1;
  let fxNote = "Quoted via live 2/2 Arc OracleGuard AggregatorV3 consensus.";
  let spreadBps = to === "USDC" ? usdcPrice.spread_bps : eurcPrice.spread_bps;

  if (from === "USDC") {
    fromUsd = Number(usdcPrice.price) / 1e8;
    spreadBps = Math.max(spreadBps, usdcPrice.spread_bps);
  } else if (from === "EURC" || from === "EUR") {
    fromUsd = Number(eurcPrice.price) / 1e8;
    spreadBps = Math.max(spreadBps, eurcPrice.spread_bps);
    fxNote = stableFxKey
      ? "StableFX Sandbox unreachable — quoted via live 2/2 Arc OracleGuard EURC/USD."
      : "Quoted via live 2/2 Arc OracleGuard EURC/USD (add CIRCLE_STABLEFX_API_KEY for live Circle StableFX RFQ).";
  } else if (from === "SBTC") {
    fromUsd = Number(btcPrice.price) / 1e8;
    spreadBps = Math.max(spreadBps, btcPrice.spread_bps);
    fxNote = "Quoted via live 2/2 Arc OracleGuard BTC/USD -> Arc stablecoin settlement.";
  } else if (from === "GBP") {
    const gbp = await fetchCoinbaseSpot("GBP-USD", 1.27);
    fromUsd = gbp.rate;
    fxNote = `Quoted via ${gbp.live ? "live Coinbase GBP/USD spot" : "fallback GBP/USD"} + 2/2 Arc OracleGuard.`;
  } else if (from === "NGN") {
    const usdNgn = await fetchCoinbaseSpot("USD-NGN", 1550);
    fromUsd = 1 / usdNgn.rate;
    fxNote = `Quoted via ${usdNgn.live ? "live Coinbase USD/NGN spot" : "fallback USD/NGN"} + 2/2 Arc OracleGuard.`;
  }

  const rate = fromUsd / toUsd;
  const outputAmount = amount * rate;

  return {
    provider: "oracle-guard-consensus" as const,
    stablefxConfigured: Boolean(stableFxKey),
    quoteId: `arc_fx_${Date.now().toString(36)}`,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    from,
    to,
    inputAmount: amount,
    outputAmount: Number(outputAmount.toFixed(6)),
    rate: Number(rate.toFixed(6)),
    oracleSources: to === "USDC" ? usdcPrice.sources_used : eurcPrice.sources_used,
    spreadBps,
    note: fxNote,
  };
}

export async function GET(req: NextRequest) {
  try {
    const fromRaw = (req.nextUrl.searchParams.get("from") ?? "EUR").toUpperCase() as SourceUnit;
    const toRaw = (req.nextUrl.searchParams.get("to") ?? "USDC").toUpperCase() as TargetUnit;
    const amount = Number(req.nextUrl.searchParams.get("amount") ?? "1");

    if (!SUPPORTED_FROM.has(fromRaw) || !SUPPORTED_TO.has(toRaw)) {
      return NextResponse.json(
        { error: `Unsupported FX pair ${fromRaw} -> ${toRaw}.` },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Amount must be greater than zero." }, { status: 400 });
    }

    const quote = await quoteFx(fromRaw, toRaw, amount);
    return NextResponse.json(quote);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      from?: string;
      to?: string;
      amount?: number | string;
    };
    const fromRaw = (body.from ?? "EUR").toUpperCase() as SourceUnit;
    const toRaw = (body.to ?? "USDC").toUpperCase() as TargetUnit;
    const amount = Number(body.amount ?? 1);

    if (!SUPPORTED_FROM.has(fromRaw) || !SUPPORTED_TO.has(toRaw)) {
      return NextResponse.json(
        { error: `Unsupported FX pair ${fromRaw} -> ${toRaw}.` },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Amount must be greater than zero." }, { status: 400 });
    }

    const quote = await quoteFx(fromRaw, toRaw, amount);
    return NextResponse.json(quote);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
