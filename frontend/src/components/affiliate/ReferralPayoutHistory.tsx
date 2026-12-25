"use client";

import type { ReactNode } from "react";
import { TxHashLink } from "@/components/ui/TxHashLink";
import { explorerAddressUrl } from "@/lib/explorer";
import { useEffectiveChainId } from "@/lib/hooks/useEffectiveChainId";
import { useI18n } from "@/lib/i18n";
import type { useReferralPayoutHistory } from "@/lib/hooks/useReferralPayoutHistory";
import { formatReferralAmount, formatReferralTotals, type ReferralPayoutRow } from "@/lib/referral/payouts";
import { shortenAddress } from "@/lib/utils";

function formatDate(ts: number, locale: string): string {
  return new Date(ts).toLocaleDateString(locale === "ja" ? "ja-JP" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function PayoutTable({
  rows,
  emptyLabel,
  amountHeader,
}: {
  rows: ReferralPayoutRow[];
  emptyLabel: string;
  amountHeader: string;
}) {
  const { t, locale } = useI18n();

  if (!rows.length) {
    return <p className="text-xs text-zinc-500 py-4 text-center">{emptyLabel}</p>;
  }

  return (
    <div className="rounded-xl border border-zinc-700 overflow-x-auto">
      <table className="w-full min-w-[18rem] text-sm">
        <thead className="bg-zinc-800/80 text-zinc-500 text-xs">
          <tr>
            <th className="py-2 px-3 text-left whitespace-nowrap">{t("affiliate.payoutDate")}</th>
            <th className="py-2 px-3 text-right whitespace-nowrap">{amountHeader}</th>
            <th className="py-2 px-3 text-right whitespace-nowrap">{t("affiliate.payoutTx")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.txHash} className="border-t border-zinc-800">
              <td className="py-2 px-3 text-zinc-400 text-xs whitespace-nowrap">
                {formatDate(row.t, locale)}
              </td>
              <td className="py-2 px-3 text-right text-emerald-400 font-medium tabular-nums whitespace-nowrap">
                {formatReferralAmount(row.amount)} {row.symbol}
              </td>
              <td className="py-2 px-3 text-right">
                <TxHashLink hash={row.txHash} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ title, sub, children }: { title: string; sub: ReactNode; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-medium text-zinc-300 mb-1">{title}</h3>
      <p className="text-[10px] text-zinc-600 mb-3 leading-relaxed">{sub}</p>
      {children}
    </div>
  );
}

export function ReferralPayoutHistory({
  boundReferrer,
  commissionHistory,
  boostHistory,
  contributionHistory,
  referees,
  boostTotals,
  isReferrer,
  isReferee,
}: ReturnType<typeof useReferralPayoutHistory>) {
  const { t } = useI18n();
  const chainId = useEffectiveChainId();

  if (!isReferrer && !isReferee) return null;

  const wallet = (address: `0x${string}`) => {
    const url = explorerAddressUrl(chainId, address);
    return url ? (
      <a href={url} target="_blank" rel="noopener noreferrer" className="font-mono text-cyan-400/90 hover:underline">
        {shortenAddress(address)}
      </a>
    ) : (
      <span className="font-mono text-zinc-500">{shortenAddress(address)}</span>
    );
  };

  return (
    <div className="space-y-6 mb-6 pt-4 border-t border-zinc-800">
      {isReferrer && (
        <>
          {referees.length > 0 && (
            <Section title={t("affiliate.refereesTitle")} sub={t("affiliate.refereesSub")}>
              <div className="rounded-xl border border-zinc-700 overflow-x-auto">
                <table className="w-full min-w-[18rem] text-sm">
                  <thead className="bg-zinc-800/80 text-zinc-500 text-xs">
                    <tr>
                      <th className="py-2 px-3 text-left whitespace-nowrap">{t("affiliate.wallet")}</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">{t("affiliate.refereesTotal")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {referees.map(({ referee, totals }) => (
                      <tr key={referee} className="border-t border-zinc-800">
                        <td className="py-2 px-3 text-xs">{wallet(referee)}</td>
                        <td className="py-2 px-3 text-right text-emerald-400 font-medium tabular-nums">
                          {totals.some((x) => x.amount > 0) ? (
                            formatReferralTotals(totals)
                          ) : (
                            <span className="text-xs text-zinc-500">{t("affiliate.refereesPending")}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}
          <Section title={t("affiliate.yourCommissionHistory")} sub={t("affiliate.yourCommissionHistorySub")}>
            <PayoutTable
              rows={commissionHistory}
              emptyLabel={t("affiliate.commissionHistoryEmpty")}
              amountHeader={t("affiliate.commissionAmount")}
            />
          </Section>
        </>
      )}

      {isReferee && (
        <Section
          title={t("affiliate.boostHistory")}
          sub={`${t("affiliate.boostHistorySub")} ${formatReferralTotals(boostTotals)}`}
        >
          <PayoutTable
            rows={boostHistory}
            emptyLabel={t("affiliate.referrerEarningsEmpty")}
            amountHeader={t("affiliate.boostAmount")}
          />
        </Section>
      )}

      {boundReferrer && (
        <Section
          title={t("affiliate.referrerEarningsTitle")}
          sub={
            <>
              {t("affiliate.referrerEarningsSub")} {wallet(boundReferrer)}
            </>
          }
        >
          <PayoutTable
            rows={contributionHistory}
            emptyLabel={t("affiliate.referrerEarningsEmpty")}
            amountHeader={t("affiliate.referrerEarningsAmount")}
          />
        </Section>
      )}

      <p className="text-[10px] text-zinc-600 leading-relaxed">{t("affiliate.payoutHistoryNote")}</p>
    </div>
  );
}
