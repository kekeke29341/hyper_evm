import { NextRequest, NextResponse } from "next/server";
import { getAddress, isAddress } from "viem";
import { MAINNET_SERVER_RPCS } from "@/lib/api/mainnetRpc";
import { checkRateLimit, clientIp } from "@/lib/api/rateLimit";
import { getDeployment } from "@/lib/contracts";
import { fetchPayoutClaims } from "@/lib/earnings/fetchPayoutClaims";

export const maxDuration = 60;

const RPC_BY_CHAIN: Record<number, string[]> = {
  998: [
    process.env.TESTNET_RPC ?? "https://rpcs.chain.link/hyperevm/testnet",
    "https://rpc.hyperliquid-testnet.xyz/evm",
  ],
  // Full-method base RPC only — logs gateways (drpc free tier) reject
  // eth_getTransactionReceipt, so MAINNET_RPC must not override this.
  999: MAINNET_SERVER_RPCS,
  31337: [process.env.RPC_URL ?? "http://127.0.0.1:8545"],
};

export async function GET(req: NextRequest) {
  const ip = clientIp(req);
  const limited = checkRateLimit(`cashdrop-payouts:${ip}`, 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } }
    );
  }

  const p = req.nextUrl.searchParams;
  const chainId = Number(p.get("chainId"));
  const addressParam = p.get("address");

  if (!chainId || !addressParam || !isAddress(addressParam)) {
    return NextResponse.json({ error: "chainId and address are required" }, { status: 400 });
  }

  const deployment = getDeployment(chainId);
  if (!deployment) {
    return NextResponse.json({ error: "Deployment not found" }, { status: 404 });
  }

  const rpcUrls = RPC_BY_CHAIN[chainId];
  if (!rpcUrls?.length) {
    return NextResponse.json({ error: "Unsupported chain" }, { status: 400 });
  }

  const { createPublicClient, fallback, http } = await import("viem");
  const chain =
    chainId === 999
      ? {
          id: 999,
          name: "HyperEVM",
          nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
          rpcUrls: { default: { http: rpcUrls } },
        }
      : chainId === 998
        ? {
            id: 998,
            name: "HyperEVM Testnet",
            nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
            rpcUrls: { default: { http: rpcUrls } },
          }
        : {
            id: chainId,
            name: "Local",
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
            rpcUrls: { default: { http: rpcUrls } },
          };

  try {
    const publicClient = createPublicClient({
      chain,
      transport: fallback(rpcUrls.map((url) => http(url, { retryCount: 0, timeout: 10_000 }))),
    });
    const claims = await fetchPayoutClaims({
      publicClient,
      deployment,
      chainId,
      userAddress: getAddress(addressParam),
    });
    return NextResponse.json(claims);
  } catch (err) {
    console.error("cashdrop payout history failed", err);
    return NextResponse.json({ error: "Payout history temporarily unavailable" }, { status: 500 });
  }
}
