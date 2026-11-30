import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  DashboardSummaryMetrics,
  NavigationModuleId,
  Organisation,
} from '../../types/domain';
import { formatIndianNumber } from '../../utils/formatters';

interface SummaryMetricsProps {
  metrics: DashboardSummaryMetrics;
  organisation: Organisation;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

/**
 * Architectural 4-column executive KPI ledger displaying the four core
 * martial arts academy indicators: Students, Instructors, Active Classes,
 * and Grading — anchored by large, bold Shippori Mincho tabular numerals.
 */
export const SummaryMetrics: React.FC<SummaryMetricsProps> = ({
  metrics,
  onNavigateModule,
}) => {
  const isLiveApi = Boolean(metrics.apiCounts);

  const instructorsCount =
    metrics.totalInstructors ?? metrics.apiCounts?.instructors ?? 0;
  const activeClassesCount = metrics.classesToday;
  const gradingCount = metrics.gradingCount ?? metrics.apiCounts?.grading ?? 0;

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
      id: 'students',
      label: 'Students',
      value: formatIndianNumber(metrics.totalKaratekas),
      metaPrimary: metrics.karatekasDeltaLabel,
      metaSecondary: isLiveApi
        ? `${metrics.activeDojos} of ${metrics.totalDojos} active dojos`
        : `${metrics.activeKaratekaRate.toFixed(1)}% active roster`,
      tone: 'positive',
      targetModule: 'students',
      progressPercent:
        !isLiveApi && metrics.activeKaratekaRate > 0
          ? metrics.activeKaratekaRate
          : undefined,
    },
    {
      id: 'instructors',
      label: 'Instructors',
      value: formatIndianNumber(instructorsCount),
      metaPrimary: `${metrics.activeDojos} operating ${
        metrics.activeDojos === 1 ? 'branch' : 'branches'
      }`,
      metaSecondary: isLiveApi
        ? 'Credentialed Sensei & Shihan'
        : `${metrics.totalMatAreas} training mats`,
      tone: 'indigo',
      targetModule: 'instructors',
    },
    {
      id: 'active-classes',
      label: 'Active Classes',
      value: formatIndianNumber(activeClassesCount),
      secondaryValue:
        metrics.todayExpected > 0
          ? `${metrics.todayAttendanceRate.toFixed(0)}% check-in`
          : undefined,
      metaPrimary:
        metrics.todayExpected > 0
          ? `${formatIndianNumber(metrics.todayAttended)} / ${formatIndianNumber(
              metrics.todayExpected,
            )} attended`
          : isLiveApi
            ? `${metrics.apiCounts?.attendance ?? 0} sessions logged`
            : 'No sessions recorded',
      metaSecondary: isLiveApi ? 'Scheduled batches' : 'Sessions today',
      tone: 'vermilion',
      targetModule: 'schedules',
      progressPercent:
        metrics.todayExpected > 0 ? metrics.todayAttendanceRate : undefined,
    },
    {
      id: 'grading',
      label: 'Grading',
      value: formatIndianNumber(gradingCount),
      metaPrimary: isLiveApi
        ? `${metrics.apiCounts?.tournaments ?? 0} tournaments`
        : 'Upcoming examinations',
      metaSecondary: isLiveApi
        ? 'Belt promotions recorded'
        : 'Kyu & Dan panels',
      tone: 'indigo',
      targetModule: 'grading',
    },
  ];

  return (
    <section aria-label="Core academy statistics">
      <div className="grid grid-cols-1 divide-y divide-[#E6E0D5] overflow-hidden rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
        {cards.map((card, idx) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigateModule(card.targetModule)}
            className={`group flex flex-col justify-between p-6 text-left transition-colors duration-150 hover:bg-[#FAF8F4] cursor-pointer sm:p-8 ${
              idx >= 2 ? 'sm:border-t sm:border-[#E6E0D5] xl:border-t-0' : ''
            } ${
              idx % 2 === 1
                ? 'sm:border-l sm:border-[#E6E0D5] xl:border-l-0'
                : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-[#534F49]">
                {card.label}
              </span>
              <ArrowUpRight className="h-4 w-4 text-[#A49C90] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#B92922]" />
            </div>

            <div className="mt-5 flex items-baseline gap-2.5 tabular-nums">
              <span className="font-display text-[36px] font-bold leading-none tracking-[-0.025em] text-[#171614] sm:text-[40px]">
                {card.value}
              </span>
              {card.secondaryValue && (
                <span className="font-mono-tabular text-[13.5px] font-semibold text-[#911E19]">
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
                      card.tone === 'vermilion' ? '#B92922' : '#1F6B48',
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
