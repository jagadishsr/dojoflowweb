import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  BeltDistributionItem,
  NavigationModuleId,
  StudentGrowthPoint,
} from '../../types/domain';
import { formatIndianNumber } from '../../utils/formatters';
import { BeltIndicator } from '../ui/BeltIndicator';
import { EmptyState } from '../ui/EmptyState';
import { SectionCard } from '../ui/SectionCard';
import { SegmentedControl } from '../ui/SegmentedControl';

interface StudentGrowthAnalyticsProps {
  growthSeries: StudentGrowthPoint[];
  beltDistribution: BeltDistributionItem[];
  totalStudents: number;
  isLiveApi?: boolean;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

type AnalyticsTab = 'growth' | 'belts';

/**
 * Genuine Student Growth & Belt Distribution analytics panel.
 * Renders chronological monthly enrollment cohorts derived strictly from
 * returned student records (admissionDate / createdAt) alongside belt rank
 * composition — never fabricating figures when dates are absent.
 */
export const StudentGrowthAnalytics: React.FC<StudentGrowthAnalyticsProps> = ({
  growthSeries,
  beltDistribution,
  totalStudents,
  isLiveApi = false,
  onNavigateModule,
}) => {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('growth');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const summary = useMemo(() => {
    const periodEnrollments = growthSeries.reduce(
      (sum, p) => sum + p.newEnrollments,
      0,
    );
    const latestPoint = growthSeries[growthSeries.length - 1] ?? null;
    const peakMonth = growthSeries.reduce<StudentGrowthPoint | null>(
      (best, item) =>
        !best || item.newEnrollments > best.newEnrollments ? item : best,
      null,
    );
    return { periodEnrollments, latestPoint, peakMonth };
  }, [growthSeries]);

  const maxBarValue = useMemo(() => {
    const peak = Math.max(
      ...growthSeries.map((p) => p.newEnrollments),
      4,
    );
    const step = peak > 20 ? 10 : 5;
    return Math.ceil(peak / step) * step;
  }, [growthSeries]);

  const maxCumulative = useMemo(() => {
    return Math.max(
      ...growthSeries.map((p) => p.cumulativeStudents),
      1,
    );
  }, [growthSeries]);

  const beltTotal = useMemo(
    () => beltDistribution.reduce((sum, item) => sum + item.count, 0),
    [beltDistribution],
  );

  const hoveredPoint =
    hoveredIdx !== null ? growthSeries[hoveredIdx] ?? null : null;

  return (
    <SectionCard
      title="Student Growth Analytics"
      subtitle={
        activeTab === 'growth'
          ? isLiveApi
            ? 'Monthly admissions derived from loaded student records'
            : 'Six-month enrollment progression across scoped dojos'
          : 'Current belt rank composition across active karatekas'
      }
      action={
        <SegmentedControl
          ariaLabel="Student analytics view"
          value={activeTab}
          onChange={(val) => {
            setActiveTab(val);
            setHoveredIdx(null);
          }}
          options={[
            { value: 'growth', label: 'Enrollment' },
            { value: 'belts', label: 'Belt Ranks' },
          ]}
        />
      }
    >
      {activeTab === 'growth' ? (
        growthSeries.length === 0 ? (
          <EmptyState
            title="No enrollment timeline available"
            description="Monthly student growth appears once student records include admission dates in the selected dojo scope."
            actionLabel="Open Student Roster"
            onAction={() => onNavigateModule('students')}
          />
        ) : (
          <div>
            {/* Inline Quantitative Header */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#EDE8DE] pb-5">
              <div className="flex flex-wrap items-center gap-x-9 gap-y-3">
                <div>
                  <p className="text-[12px] font-medium text-[#787268]">
                    Total Roster
                  </p>
                  <p className="mt-1 font-display text-[24px] font-bold leading-none tracking-[-0.02em] text-[#171614] tabular-nums">
                    {formatIndianNumber(totalStudents)}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] font-medium text-[#787268]">
                    Window Admissions
                  </p>
                  <p className="mt-1 font-display text-[24px] font-bold leading-none tracking-[-0.02em] text-[#1F6B48] tabular-nums">
                    +{formatIndianNumber(summary.periodEnrollments)}
                  </p>
                </div>
                {summary.peakMonth && (
                  <div>
                    <p className="text-[12px] font-medium text-[#787268]">
                      Peak Cohort
                    </p>
                    <p className="mt-1.5 text-[14.5px] font-semibold text-[#171614] tabular-nums">
                      {summary.peakMonth.label} · +{summary.peakMonth.newEnrollments}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4 text-[12px] font-medium text-[#534F49]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-[2px] bg-[#1E3251]"
                    aria-hidden="true"
                  />
                  New admissions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-0.5 w-4 rounded-full bg-[#B92922]"
                    aria-hidden="true"
                  />
                  Cumulative trend
                </span>
              </div>
            </div>

            {/* Detail Hover Bar */}
            <div className="mb-3 flex min-h-[22px] items-center justify-between text-[13px]">
              {hoveredPoint ? (
                <div className="flex flex-wrap items-center gap-x-2 text-[#171614] tabular-nums">
                  <span className="font-bold">{hoveredPoint.label}</span>
                  <span className="text-[#C8B598]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-semibold text-[#1E3251]">
                    +{hoveredPoint.newEnrollments} new admissions
                  </span>
                  <span className="text-[#787268]">
                    ({formatIndianNumber(hoveredPoint.cumulativeStudents)}{' '}
                    cumulative)
                  </span>
                </div>
              ) : (
                <span className="text-[#787268]">
                  Hover or focus any month to inspect enrollment volume
                </span>
              )}
            </div>

            {/* Precision SVG Bar + Trend Overlay */}
            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 640 218"
                className="h-[214px] w-full min-w-[420px] select-none"
                role="img"
                aria-label="Student enrollment growth bar and cumulative trend chart"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const val = Math.round(maxBarValue * ratio);
                  const y = 176 - ratio * 144;
                  return (
                    <g key={ratio}>
                      <line
                        x1="44"
                        y1={y}
                        x2="622"
                        y2={y}
                        stroke={ratio === 0 ? '#CFC7B8' : '#EDE8DE'}
                        strokeWidth="1"
                        strokeDasharray={ratio === 0 ? undefined : '3 3'}
                      />
                      <text
                        x="36"
                        y={y + 4}
                        textAnchor="end"
                        fill="#787268"
                        fontSize="11"
                        fontWeight="500"
                        style={{
                          fontVariantNumeric: 'tabular-nums',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Monthly Admission Bars */}
                {growthSeries.map((point, index) => {
                  const chartW = 564;
                  const slotW = chartW / growthSeries.length;
                  const barW = Math.min(44, Math.max(22, slotW * 0.42));
                  const cx = 52 + slotW * index + slotW / 2;
                  const barH = Math.max(
                    4,
                    (point.newEnrollments / maxBarValue) * 144,
                  );
                  const y = 176 - barH;
                  const isHovered = hoveredIdx === index;
                  const isLatest = index === growthSeries.length - 1;

                  return (
                    <g
                      key={point.monthKey}
                      className="cursor-pointer"
                      tabIndex={0}
                      role="button"
                      aria-label={`${point.label}: ${point.newEnrollments} new admissions, ${point.cumulativeStudents} cumulative`}
                      onMouseEnter={() => setHoveredIdx(index)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onFocus={() => setHoveredIdx(index)}
                      onBlur={() => setHoveredIdx(null)}
                    >
                      <rect
                        x={cx - slotW / 2}
                        y="16"
                        width={slotW}
                        height="192"
                        fill="transparent"
                      />
                      <rect
                        x={cx - barW / 2}
                        y={y}
                        width={barW}
                        height={barH}
                        rx="2"
                        fill={isHovered || isLatest ? '#1E3251' : '#C8B598'}
                        opacity={hoveredIdx !== null && !isHovered ? 0.5 : 1}
                      />
                      <text
                        x={cx}
                        y="198"
                        textAnchor="middle"
                        fill={isHovered || isLatest ? '#171614' : '#787268'}
                        fontSize="11.5"
                        fontWeight={isHovered || isLatest ? '700' : '500'}
                      >
                        {point.label}
                      </text>
                    </g>
                  );
                })}

                {/* Cumulative Vermilion Trend Line */}
                {growthSeries.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#B92922"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={growthSeries
                      .map((point, index) => {
                        const slotW = 564 / growthSeries.length;
                        const cx = 52 + slotW * index + slotW / 2;
                        const minCum = Math.min(
                          ...growthSeries.map((p) => p.cumulativeStudents),
                        );
                        const span = Math.max(1, maxCumulative - minCum);
                        const norm = (point.cumulativeStudents - minCum) / span;
                        const cy = 148 - norm * 108;
                        return `${cx},${cy}`;
                      })
                      .join(' ')}
                  />
                )}

                {growthSeries.map((point, index) => {
                  const slotW = 564 / growthSeries.length;
                  const cx = 52 + slotW * index + slotW / 2;
                  const minCum = Math.min(
                    ...growthSeries.map((p) => p.cumulativeStudents),
                  );
                  const span = Math.max(1, maxCumulative - minCum);
                  const norm =
                    growthSeries.length > 1
                      ? (point.cumulativeStudents - minCum) / span
                      : 0.5;
                  const cy = 148 - norm * 108;
                  const isHovered = hoveredIdx === index;

                  return (
                    <circle
                      key={`dot-${point.monthKey}`}
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 5 : 3.5}
                      fill="#FFFFFF"
                      stroke="#B92922"
                      strokeWidth="2"
                      className="pointer-events-none"
                    />
                  );
                })}
              </svg>
            </div>
          </div>
        )
      ) : beltDistribution.length === 0 ? (
        <EmptyState
          title="No belt rank distribution available"
          description="Belt composition appears once active students are loaded for this dojo scope."
          actionLabel="Open Student Roster"
          onAction={() => onNavigateModule('students')}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-[12.5px] text-[#787268]">
            <span>Rank composition across loaded karatekas</span>
            <span className="font-mono-tabular font-semibold text-[#171614]">
              {formatIndianNumber(beltTotal)} profiles analysed
            </span>
          </div>

          <div className="divide-y divide-[#EDE8DE] border-t border-[#EDE8DE]">
            {beltDistribution.map((item) => {
              const share =
                beltTotal > 0 ? Math.round((item.count / beltTotal) * 100) : 0;
              return (
                <div key={item.belt} className="py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <BeltIndicator beltColor={item.belt} rankLabel={item.belt} />
                    <div className="flex items-baseline gap-2.5 font-mono-tabular text-[13px]">
                      <span className="font-semibold text-[#171614]">
                        {formatIndianNumber(item.count)}
                      </span>
                      <span className="text-[12px] text-[#787268]">
                        {share}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-[4px] w-full overflow-hidden rounded-full bg-[#EDE8DE]">
                    <div
                      className="h-full rounded-full bg-[#1E3251]"
                      style={{ width: `${Math.max(4, share)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between border-t border-[#EDE8DE] pt-4">
        <span className="text-[12px] text-[#787268]">
          {isLiveApi
            ? 'Computed directly from authenticated Management API student records'
            : 'Scoped dynamically to selected branch'}
        </span>
        <button
          type="button"
          onClick={() => onNavigateModule('students')}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#171614] hover:text-[#B92922] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Manage students</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </SectionCard>
  );
};
