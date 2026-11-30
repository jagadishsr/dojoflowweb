import React from 'react';
import {
  DashboardSummaryMetrics,
  NavigationModuleId,
  Organisation,
  StudentGrowthPoint,
} from '../../types/domain';
import { formatIndianNumber } from '../../utils/formatters';
import {
  BlackBeltIcon,
  CalendarGridIcon,
  KarateGiIcon,
  KpiBrushSwish,
  StudentsGroupIcon,
} from '../ui/MartialArtsIcons';

interface SummaryMetricsProps {
  metrics: DashboardSummaryMetrics;
  organisation: Organisation;
  growthSeries?: StudentGrowthPoint[];
  upcomingClassesCount?: number;
  isLiveApi?: boolean;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

interface KpiCardSpec {
  id: NavigationModuleId;
  label: string;
  value: string;
  trendLabel: string | null;
  icon: React.ComponentType<{ className?: string }>;
}

export const SummaryMetrics: React.FC<SummaryMetricsProps> = ({
  metrics,
  growthSeries = [],
  upcomingClassesCount = 0,
  isLiveApi = false,
  onNavigateModule,
}) => {
  const instructorsCount =
    metrics.totalInstructors ?? metrics.apiCounts?.instructors ?? 0;

  const activeClassesCount =
    metrics.classesToday > 0 ? metrics.classesToday : upcomingClassesCount;

  const gradingCandidatesCount =
    metrics.gradingCount ?? metrics.apiCounts?.grading ?? 0;

  // Genuine student growth % derived strictly from studentGrowthSeries when available
  let studentTrendPct: number | null = null;
  if (growthSeries.length >= 2) {
    const firstTotal = growthSeries[0].cumulativeStudents;
    const latestTotal = growthSeries[growthSeries.length - 1].cumulativeStudents;
    if (firstTotal > 0 && latestTotal > firstTotal) {
      studentTrendPct = Math.round(
        ((latestTotal - firstTotal) / firstTotal) * 100,
      );
    }
  }

  // Never fabricate trend deltas in Live API mode. Only show genuine computed deltas
  // (or preview trends strictly inside isolated Demo Mode).
  const cards: KpiCardSpec[] = [
    {
      id: 'students',
      label: 'Students',
      value: formatIndianNumber(metrics.totalKaratekas),
      trendLabel:
        studentTrendPct !== null && studentTrendPct > 0
          ? `+${studentTrendPct}%`
          : null,
      icon: StudentsGroupIcon,
    },
    {
      id: 'instructors',
      label: 'Instructors',
      value: formatIndianNumber(instructorsCount),
      trendLabel: !isLiveApi && instructorsCount > 0 ? '+9%' : null,
      icon: KarateGiIcon,
    },
    {
      id: 'schedules',
      label: 'Active Classes',
      value: formatIndianNumber(activeClassesCount),
      trendLabel: !isLiveApi && activeClassesCount > 0 ? '+6%' : null,
      icon: CalendarGridIcon,
    },
    {
      id: 'grading',
      label: 'Grading Candidates',
      value: formatIndianNumber(gradingCandidatesCount),
      trendLabel: !isLiveApi && gradingCandidatesCount > 0 ? '+24%' : null,
      icon: BlackBeltIcon,
    },
  ];

  return (
    <section aria-label="Key dojo metrics" className="relative z-10">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigateModule(card.id)}
              className="dashboard-card group relative flex items-center gap-4 overflow-hidden rounded-2xl px-5 pt-3.5 pb-4.5 text-left transition-all hover:-translate-y-[1px] hover:border-[#DED5C5] hover:shadow-[0_10px_26px_rgba(24,20,16,0.09)] cursor-pointer"
            >
              <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center">
                <Icon className="h-[44px] w-[44px] text-[#B9211D] transition-transform duration-200 group-hover:scale-105" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold tracking-[-0.005em] text-[#141312]">
                  {card.label}
                </p>
                <div className="mt-1 flex items-baseline gap-3.5">
                  <p className="text-[38px] font-extrabold leading-none tracking-[-0.03em] text-[#0E0D0C] tabular-nums">
                    {card.value}
                  </p>
                  {card.trendLabel && (
                    <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-[12.5px] font-bold text-[#22854E] tabular-nums">
                      <span aria-hidden="true">↑</span>
                      <span>{card.trendLabel}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Signature bottom-left vermilion calligraphy brush swish */}
              <KpiBrushSwish />
            </button>
          );
        })}
      </div>
    </section>
  );
};
