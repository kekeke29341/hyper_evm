#!/usr/bin/env node
/**
 * Manage operator-registered referrals for people who never signed bindReferrer.
 *   node scripts/manual-referral.mjs list
 *   node scripts/manual-referral.mjs add <referee> <referrer> [--apply] [--non-depositor-referrer]
 *   node scripts/manual-referral.mjs remove <referee> [--apply]
 * Without --apply it only previews. Sends no transactions; daily-rewards.mjs reads the file.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { buildCashdropEntries, fetchReferrerMap, mergeManualReferrals } from "./lib/referral-allocation.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { createPublicClient, fallback, getAddress, http } = await import(
  pathToFileURL(path.join(root, "frontend/node_modules/viem/_esm/index.js")).href
);
const dir = path.join(root, "frontend/src/lib/contracts/deployments");
const file = path.join(dir, "manual-referrals-999.json");
const deployment = JSON.parse(fs.readFileSync(path.join(dir, "999.json"), "utf8"));
const list = JSON.parse(fs.readFileSync(file, "utf8"));

const apply = process.argv.includes("--apply");
const allowOutsideReferrer = process.argv.includes("--non-depositor-referrer");
const [cmd, ...raw] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const fail = (msg) => {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
};
const parse = (value, name) => {
  try {
    return getAddress(value);
  } catch {
    return fail(`${name} is not a valid address: ${value ?? "(missing)"}`);
  }
};
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

const client = createPublicClient({
  transport: fallback(
    ["https://rpc.hyperliquid.xyz/evm", "https://hyperliquid.drpc.org"].map((u) => http(u, { retryCount: 3 }))
  ),
});
const holders = deployment.vaultShareHolders;
const people = [
  ...new Set(
    [...holders, ...deployment.pools.flatMap((p) => p.cashdrop?.vaultShareHolders ?? [])].map((h) =>
      getAddress(h.address)
    )
  ),
];
const onChainFor = (addresses) =>
  fetchReferrerMap(client, deployment.referralRegistry, addresses.map((address) => ({ address })));

if (cmd === "list") {
  const onChain = await onChainFor([...new Set([...people, ...list.map((r) => getAddress(r.referee))])]);
  for (const [referee, referrer] of onChain) console.log(`on-chain  ${getAddress(referee)} <- ${referrer}`);
  for (const r of list) {
    const note = onChain.has(r.referee.toLowerCase()) ? "  (superseded by on-chain)" : "";
    console.log(`manual    ${r.referee} <- ${r.referrer}${note}`);
  }
  if (!onChain.size && !list.length) console.log("No referrals registered.");
  process.exit(0);
}

let next;
if (cmd === "add") {
  const referee = parse(raw[0], "referee");
  const referrer = parse(raw[1], "referrer");
  if (same(referee, referrer)) fail("referee and referrer are the same wallet");
  if (list.some((r) => same(r.referee, referee))) fail("this referee is already registered; remove it first");
  if (!people.includes(referee)) fail(`referee ${referee} is not a current depositor; check the address`);
  if (!people.includes(referrer) && !allowOutsideReferrer) {
    fail(`referrer ${referrer} is not a current depositor; if the address is right, add --non-depositor-referrer`);
  }
  const onChain = await onChainFor([referee, referrer]);
  if (onChain.has(referee.toLowerCase())) fail(`referee is already bound on-chain to ${onChain.get(referee.toLowerCase())}`);
  next = [...list, { referee, referrer }];
  if (mergeManualReferrals(onChain, next).warnings.length) fail("these two wallets would refer each other");
} else if (cmd === "remove") {
  const referee = parse(raw[0], "referee");
  next = list.filter((r) => !same(r.referee, referee));
  if (next.length === list.length) fail("no manual referral for that wallet");
} else {
  fail("usage: list | add <referee> <referrer> [--apply] | remove <referee> [--apply]");
}

// Preview on the latest HYPE/USDC distribution: the pool is fixed, so boosts come out of other shares.
const pending = BigInt(deployment.lastCashdropDistribution.amount);
const totalShares = holders.reduce((s, h) => s + BigInt(h.shares), 0n);
const onChain = await onChainFor(holders.map((h) => h.address));
const payout = (rows) =>
  new Map(
    buildCashdropEntries({ holders, pending, totalShares, referrers: mergeManualReferrals(onChain, rows).referrers }).map(
      (e) => [e.address, e.amount]
    )
  );
const before = payout(list);
const after = payout(next);
const usdc = (v) => (Number(v) / 1e6).toFixed(4).padStart(10);
console.log(`Preview with the latest distribution (${usdc(pending).trim()} USDC in total, unchanged):`);
for (const [address, amount] of after) {
  const diff = amount - (before.get(address) ?? 0n);
  console.log(`  ${address} ${usdc(before.get(address) ?? 0n)} -> ${usdc(amount)}  (${diff >= 0n ? "+" : ""}${usdc(diff).trim()})`);
}
if (!apply) {
  console.log("PREVIEW ONLY. Add --apply to save.");
} else {
  fs.writeFileSync(file, JSON.stringify(next, null, 2) + "\n");
  console.log(`SAVED: ${next.length} manual referral(s)`);
}
