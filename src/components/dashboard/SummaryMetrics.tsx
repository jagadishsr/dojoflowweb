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
    tone: 'positive' | 'neutral' | 'crimson';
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
      tone: 'neutral',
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
      tone: 'crimson',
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigateModule(card.targetModule)}
            className="group flex flex-col justify-between rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] p-5 text-left transition-colors hover:border-[#CFCBC2] cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#555B6A]">
                {card.label}
              </span>
              <ArrowUpRight className="h-4 w-4 text-[#A0A5B1] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#20232B]" />
            </div>

            <div className="mt-3.5 flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[28px] font-bold leading-none tracking-[-0.03em] text-[#20232B]">
                {card.value}
              </span>
              {card.secondaryValue && (
                <span className="text-[15px] font-semibold text-[#7B8190]">
                  {card.secondaryValue}
                </span>
              )}
            </div>

            {typeof card.progressPercent === 'number' && (
              <div
                className="mt-3.5 h-[3px] w-full overflow-hidden rounded-full bg-[#EFECE6]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, card.progressPercent))}%`,
                    backgroundColor:
                      card.tone === 'crimson' ? '#C9212B' : '#20232B',
                  }}
                />
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] tabular-nums">
              <span
                className={
                  card.tone === 'positive'
                    ? 'font-semibold text-[#1F7A4D]'
                    : card.tone === 'crimson'
                      ? 'font-semibold text-[#971923]'
                      : 'font-semibold text-[#20232B]'
                }
              >
                {card.metaPrimary}
              </span>
              <span className="text-[#CFCBC2]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#7B8190]">{card.metaSecondary}</span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
