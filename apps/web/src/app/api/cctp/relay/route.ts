import { NextRequest, NextResponse } from "next/server";
import { isAddress, type Address, type Hex } from "viem";
import {
  fetchCctpV2Attestation,
  getArcScanTxUrl,
  KREST_CCTP_RECEIVER_ABI,
  privateKeySigner,
} from "krest-agent-pay";
import { getOwnerPrivateKey, getServerKrestContext } from "@/lib/server-krest";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      message?: Hex;
      attestation?: Hex;
      sourceDomain?: number;
      burnTxHash?: Hex;
      beneficiary?: Address;
      lockAsPrincipal?: boolean;
    };

    const { config, client } = getServerKrestContext();
    const receiver = config.cctpReceiverAddress;
    if (!receiver) {
      return NextResponse.json(
        { error: "KrestCctpReceiver is not configured in environment." },
        { status: 400 }
      );
    }

    if (!body.beneficiary || !isAddress(body.beneficiary)) {
      return NextResponse.json(
        { error: "Invalid beneficiary EVM address." },
        { status: 400 }
      );
    }

    let message = body.message;
    let attestation = body.attestation;

    if ((!message || !attestation) && body.burnTxHash && typeof body.sourceDomain === "number") {
      const att = await fetchCctpV2Attestation(body.sourceDomain, body.burnTxHash);
      if (att.status !== "complete" || !att.message || !att.attestation) {
        return NextResponse.json(
          { status: "pending", error: "Circle Iris attestation is still pending." },
          { status: 202 }
        );
      }
      message = att.message;
      attestation = att.attestation;
    }

    if (!message?.startsWith("0x") || !attestation?.startsWith("0x")) {
      return NextResponse.json(
        { error: "Missing signed Circle CCTP V2 message or attestation." },
        { status: 400 }
      );
    }

    const lockAsPrincipal = body.lockAsPrincipal !== false;
    const relayer = privateKeySigner(getOwnerPrivateKey(), config);

    const { request } = await client.publicClient.simulateContract({
      address: receiver,
      abi: KREST_CCTP_RECEIVER_ABI,
      functionName: "relayAndDeposit",
      args: [message, attestation, body.beneficiary, lockAsPrincipal],
      account: relayer.walletClient.account ?? relayer.address,
    });

    const txHash = await relayer.walletClient.writeContract(request);
    const receipt = await client.publicClient.waitForTransactionReceipt({ hash: txHash });
    if (receipt.status !== "success") {
      throw new Error(`Arc CCTP relay transaction ${txHash} reverted.`);
    }

    return NextResponse.json({
      relayed: true,
      txHash,
      explorerUrl: getArcScanTxUrl(config.explorerUrl, txHash),
      beneficiary: body.beneficiary,
      lockAsPrincipal,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
