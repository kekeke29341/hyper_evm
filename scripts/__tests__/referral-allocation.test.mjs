import test from "node:test";
import assert from "node:assert/strict";
import { buildCashdropEntries, mergeManualReferrals, referralCommissions } from "../lib/referral-allocation.mjs";

const ALICE = "0x1111111111111111111111111111111111111111";
const BOB = "0x2222222222222222222222222222222222222222";

test("pro-rata cashdrop split", () => {
  const entries = buildCashdropEntries({
    holders: [
      { address: ALICE, shares: 60n },
      { address: BOB, shares: 40n },
    ],
    pending: 10_000n,
    totalShares: 100n,
  });
  const sum = entries.reduce((s, e) => s + e.amount, 0n);
  assert.equal(sum, 10_000n);
  assert.equal(entries.find((e) => e.address === ALICE)?.amount, 6000n);
  assert.equal(entries.find((e) => e.address === BOB)?.amount, 4000n);
});

test("referral boost normalizes to pending pool", () => {
  const referrers = new Map();
  referrers.set(BOB.toLowerCase(), ALICE);

  const entries = buildCashdropEntries({
    holders: [{ address: BOB, shares: 100n }],
    pending: 10_000n,
    totalShares: 100n,
    referrers,
  });

  const sum = entries.reduce((s, e) => s + e.amount, 0n);
  assert.equal(sum, 10_000n);
  assert.equal(entries.find((e) => e.address === BOB)?.amount, 8750n);
  assert.equal(entries.find((e) => e.address === ALICE)?.amount, 1250n);
});

test("recorded commissions match what the referrer is actually paid", () => {
  const CAROL = "0x3333333333333333333333333333333333333333";
  const args = {
    holders: [
      { address: ALICE, shares: 50n },
      { address: BOB, shares: 30n },
      { address: CAROL, shares: 20n },
    ],
    pending: 1_000_000n,
    totalShares: 100n,
  };
  // ALICE holds no shares of her own here, so her whole payout is commission.
  const noOwnShares = { ...args, holders: args.holders.slice(1), totalShares: 50n };
  const referrers = new Map([
    [BOB.toLowerCase(), ALICE],
    [CAROL.toLowerCase(), ALICE],
  ]);
  const rows = referralCommissions({ ...noOwnShares, referrers });
  assert.deepEqual(rows.map((r) => r.referee), [BOB, CAROL]);
  const paid = buildCashdropEntries({ ...noOwnShares, referrers }).find((e) => e.address === ALICE).amount;
  const recorded = rows.reduce((s, r) => s + r.amount, 0n);
  assert.ok(paid - recorded >= 0n && paid - recorded <= 2n, `${paid} vs ${recorded}`);
  assert.ok(rows.every((r) => r.amount - 3n * r.bonus >= 0n && r.amount - 3n * r.bonus <= 2n)); // 15% vs 5%
  assert.deepEqual(referralCommissions(args), []);
  assert.deepEqual(referralCommissions({ ...args, pending: 0n, referrers }), []);
});

test("manual referrals fill gaps, on-chain wins, bad rows are skipped", () => {
  const CAROL = "0x3333333333333333333333333333333333333333";
  const onChain = new Map([[BOB.toLowerCase(), ALICE]]);
  const { referrers, applied, warnings } = mergeManualReferrals(onChain, [
    { referee: BOB, referrer: CAROL }, // already bound on-chain
    { referee: CAROL, referrer: BOB },
    { referee: ALICE, referrer: BOB }, // mutual with BOB -> ALICE
    { referee: "0x12", referrer: ALICE },
  ]);
  assert.equal(referrers.get(BOB.toLowerCase()), ALICE);
  assert.equal(referrers.get(CAROL.toLowerCase()), BOB);
  assert.equal(referrers.has(ALICE.toLowerCase()), false);
  assert.equal(applied, 1);
  assert.equal(warnings.length, 2);
  assert.equal(onChain.size, 1);
  assert.equal(mergeManualReferrals(onChain, null).applied, 0);
});
