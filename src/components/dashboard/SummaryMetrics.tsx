import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  DashboardSummaryMetrics,
  NavigationModuleId,
  Organisation,
} from '../../types/domain';
import {
  formatCurrencyAmount,
  formatIndianNumber,
} from '../../utils/formatters';

interface SummaryMetricsProps {
  metrics: DashboardSummaryMetrics;
  organisation: Organisation;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

/**
 * Architectural 4-column executive metric ledger.
 * Uses a single unified sheet with shoji hairline dividers rather than four
 * disconnected floating SaaS cards, anchored by oversized Shippori Mincho numerals.
 */
export const SummaryMetrics: React.FC<SummaryMetricsProps> = ({
  metrics,
  organisation,
  onNavigateModule,
}) => {
  const formatCurrency = (amount: number) =>
    formatCurrencyAmount(amount, organisation.currencySymbol);

  const isLiveApi = Boolean(metrics.apiCounts);

  const cards: Array<{
    id: string;
    label: string;
    value: string;
    secondaryValue?: string;
    metaPrimary: string;
    metaSecondary: string;
    tone: 'positive' | 'indigo' | 'vermilion';
    targetModule: NavigationModuleId;
    progressPercent?: number;
  }> = [
    {
      id: 'karatekas',
      label: 'Total Karatekas',
      value: formatIndianNumber(metrics.totalKaratekas),
      metaPrimary: metrics.karatekasDeltaLabel,
      metaSecondary: isLiveApi
        ? 'Organisation roster'
        : `${metrics.activeKaratekaRate.toFixed(1)}% active roster`,
      tone: 'positive',
      targetModule: 'students',
    },
    {
      id: 'dojos',
      label: 'Active Dojos',
      value: `${formatIndianNumber(metrics.activeDojos)}`,
      secondaryValue: `/ ${formatIndianNumber(metrics.totalDojos)}`,
      metaPrimary: `${metrics.activeDojos} of ${metrics.totalDojos} active`,
      metaSecondary: isLiveApi
        ? `${metrics.apiCounts?.tournaments ?? 0} tournaments`
        : `${metrics.totalMatAreas} training mats`,
      tone: 'indigo',
      targetModule: 'dojos',
    },
    {
      id: 'attendance',
      label: "Today's Attendance",
      value: `${formatIndianNumber(metrics.todayAttended)}`,
      secondaryValue:
        metrics.todayExpected > 0
          ? `/ ${formatIndianNumber(metrics.todayExpected)}`
          : undefined,
      metaPrimary:
        metrics.todayExpected > 0
          ? `${metrics.todayAttendanceRate.toFixed(1)}% check-in rate`
          : isLiveApi
            ? `${metrics.apiCounts?.attendance ?? 0} sessions recorded`
            : 'No sessions recorded',
      metaSecondary: isLiveApi
        ? `${metrics.classesToday} schedules loaded`
        : `${metrics.classesToday} classes today`,
      tone: 'vermilion',
      targetModule: 'attendance',
      progressPercent:
        metrics.todayExpected > 0 ? metrics.todayAttendanceRate : undefined,
    },
    {
      id: 'fees',
      label: 'Fee Collection',
      value: formatCurrency(metrics.feeCollected),
      metaPrimary:
        metrics.feeExpected > 0
          ? `${metrics.feeCollectionRate.toFixed(1)}% of ${formatCurrency(
              metrics.feeExpected,
            )}`
          : 'Loaded receipts total',
      metaSecondary: metrics.billingCycleLabel,
      tone: 'positive',
      targetModule: 'fees',
      progressPercent:
        metrics.feeExpected > 0 ? metrics.feeCollectionRate : undefined,
    },
  ];

  return (
    <section aria-label="Key dojo administration metrics">
      <div className="grid grid-cols-1 divide-y divide-[#E6E0D5] overflow-hidden rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
        {cards.map((card, idx) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigateModule(card.targetModule)}
            className={`group flex flex-col justify-between p-6 text-left transition-colors hover:bg-[#FAF8F4] cursor-pointer sm:p-7 ${
              idx >= 2 ? 'sm:border-t sm:border-[#E6E0D5] xl:border-t-0' : ''
            } ${
              idx % 2 === 1
                ? 'sm:border-l sm:border-[#E6E0D5] xl:border-l-0'
                : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#534F49]">
                {card.label}
              </span>
              <ArrowUpRight className="h-4 w-4 text-[#A49C90] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#B92922]" />
            </div>

            <div className="mt-4 flex items-baseline gap-2 tabular-nums">
              <span className="font-display text-[32px] font-bold leading-none tracking-[-0.025em] text-[#171614] sm:text-[34px]">
                {card.value}
              </span>
              {card.secondaryValue && (
                <span className="font-mono-tabular text-[15px] font-medium text-[#787268]">
                  {card.secondaryValue}
                </span>
              )}
            </div>

            {typeof card.progressPercent === 'number' && (
              <div
                className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-[#EDE8DE]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, card.progressPercent))}%`,
                    backgroundColor:
                      card.tone === 'vermilion' ? '#B92922' : '#1E3251',
                  }}
                />
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] tabular-nums">
              <span
                className={
                  card.tone === 'positive'
                    ? 'font-semibold text-[#1F6B48]'
                    : card.tone === 'vermilion'
                      ? 'font-semibold text-[#911E19]'
                      : 'font-semibold text-[#1E3251]'
                }
              >
                {card.metaPrimary}
              </span>
              <span className="text-[#C8B598]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#787268]">{card.metaSecondary}</span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
