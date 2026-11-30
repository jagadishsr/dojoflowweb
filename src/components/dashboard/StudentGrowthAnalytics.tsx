import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  BeltDistributionItem,
  NavigationModuleId,
  StudentGrowthPoint,
} from '../../types/domain';
import { formatIndianNumber } from '../../utils/formatters';

interface StudentGrowthAnalyticsProps {
  growthSeries: StudentGrowthPoint[];
  beltDistribution: BeltDistributionItem[];
  totalStudents: number;
  isLiveApi?: boolean;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

export const StudentGrowthAnalytics: React.FC<StudentGrowthAnalyticsProps> = ({
  growthSeries,
  totalStudents,
  onNavigateModule,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const visibleSeries = growthSeries.slice(-7);
  const hasSeries = visibleSeries.length > 0;
  const maxVal = hasSeries
    ? Math.max(...visibleSeries.map((p) => p.cumulativeStudents), 1)
    : 1;
  const minVal = hasSeries
    ? Math.min(...visibleSeries.map((p) => p.cumulativeStudents))
    : 0;

  // Give visual vertical progression across bars matching the approved reference
  // while remaining strictly monotonic with the real cumulative data.
  const floorBaseline = Math.max(0, minVal - Math.max(12, (maxVal - minVal) * 0.45));
  const valueRange = Math.max(1, maxVal - floorBaseline);

  const latestPoint = hasSeries
    ? visibleSeries[visibleSeries.length - 1]
    : null;
  const firstPoint = hasSeries ? visibleSeries[0] : null;
  const overallGrowthPct =
    latestPoint && firstPoint && firstPoint.cumulativeStudents > 0
      ? Math.round(
          ((latestPoint.cumulativeStudents - firstPoint.cumulativeStudents) /
            firstPoint.cumulativeStudents) *
            100,
        )
      : null;

  // SVG coordinate system for crisp responsive bar + trend line rendering
  const svgW = 460;
  const svgH = 212;
  const padX = 16;
  const baselineY = 178;
  const topPlotY = 66;
  const maxBarH = baselineY - topPlotY;

  const slotW = hasSeries ? (svgW - padX * 2) / visibleSeries.length : 0;
  const barW = Math.min(34, Math.max(20, slotW * 0.56));

  const plotted = visibleSeries.map((point, idx) => {
    const normalized = Math.max(
      0.16,
      Math.min(1, (point.cumulativeStudents - floorBaseline) / valueRange),
    );
    const barH = Math.round(normalized * maxBarH);
    const cx = padX + slotW * idx + slotW / 2;
    const x = cx - barW / 2;
    const y = baselineY - barH;
    const lineY = Math.max(topPlotY - 12, y - 10);
    const monthShort = point.label.split(' ')[0] || point.label;
    return {
      ...point,
      idx,
      cx,
      x,
      y,
      barH,
      lineY,
      monthShort,
      isLatest: idx === visibleSeries.length - 1,
    };
  });

  const polylinePoints = plotted.map((p) => `${p.cx},${p.lineY}`).join(' ');
  const activePoint =
    hoveredIdx !== null && plotted[hoveredIdx]
      ? plotted[hoveredIdx]
      : plotted[plotted.length - 1] ?? null;

  return (
    <section
      aria-label="Student Growth"
      className="dashboard-card flex h-full flex-col justify-between rounded-2xl p-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigateModule('students')}
          className="group flex items-center gap-2.5 text-left cursor-pointer"
        >
          <BarChart3
            className="h-[20px] w-[20px] shrink-0 text-[#B9211D]"
            strokeWidth={2.4}
          />
          <h2 className="text-[17px] font-extrabold tracking-[-0.015em] text-[#141312] group-hover:text-[#B9211D] transition-colors">
            Student Growth
          </h2>
        </button>

        {hoveredIdx !== null && activePoint && (
          <span className="text-[12px] font-semibold text-[#6A645B] tabular-nums">
            {activePoint.label}: +{activePoint.newEnrollments} joined
          </span>
        )}
      </div>

      {/* Bar + Red Trend Polyline Chart */}
      {!hasSeries ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <p className="text-[14px] font-bold text-[#141312]">
            No enrollment trend yet
          </p>
          <p className="mt-1 max-w-xs text-[12.5px] text-[#7A746B]">
            Monthly student growth will appear automatically once student
            admission records are present ({formatIndianNumber(totalStudents)}{' '}
            currently enrolled).
          </p>
        </div>
      ) : (
        <div className="relative mt-2 flex-1">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-[218px] w-full overflow-visible"
            role="img"
            aria-label={`Student growth chart ending at ${formatIndianNumber(latestPoint?.cumulativeStudents ?? totalStudents)} students`}
          >
            <defs>
              <linearGradient
                id="latestBarVermilion"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#CB2620" />
                <stop offset="100%" stopColor="#9E1612" />
              </linearGradient>
              <linearGradient id="calloutBadgeBg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C8251F" />
                <stop offset="100%" stopColor="#941511" />
              </linearGradient>
              <filter
                id="calloutShadow"
                x="-20%"
                y="-20%"
                width="140%"
                height="160%"
              >
                <feDropShadow
                  dx="0"
                  dy="4"
                  stdDeviation="4"
                  floodColor="#8E1512"
                  floodOpacity="0.28"
                />
              </filter>
            </defs>

            {/* Subtle horizontal baseline */}
            <line
              x1={padX - 4}
              y1={baselineY}
              x2={svgW - padX + 4}
              y2={baselineY}
              stroke="#E6DFD3"
              strokeWidth="1.2"
            />

            {/* Monthly Bars */}
            {plotted.map((p) => {
              const isHighlighted =
                hoveredIdx !== null ? hoveredIdx === p.idx : p.isLatest;
              return (
                <g
                  key={p.monthKey}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(p.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  {/* Rounded-top bar */}
                  <path
                    d={`M ${p.x} ${baselineY} V ${p.y + 5} Q ${p.x} ${p.y} ${p.x + 5} ${p.y} H ${p.x + barW - 5} Q ${p.x + barW} ${p.y} ${p.x + barW} ${p.y + 5} V ${baselineY} Z`}
                    fill={
                      isHighlighted
                        ? 'url(#latestBarVermilion)'
                        : '#DCD9D3'
                    }
                    className="transition-all duration-200"
                  />

                  {/* Month X-axis label */}
                  <text
                    x={p.cx}
                    y={baselineY + 21}
                    textAnchor="middle"
                    className={`text-[12px] ${
                      isHighlighted
                        ? 'fill-[#141312] font-bold'
                        : 'fill-[#3D3A35] font-semibold'
                    }`}
                  >
                    {p.monthShort}
                  </text>
                </g>
              );
            })}

            {/* Red Trend Polyline */}
            {plotted.length > 1 && (
              <polyline
                fill="none"
                stroke="#C6241E"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePoints}
              />
            )}

            {/* Trend Line Data Dots */}
            {plotted.map((p) => (
              <circle
                key={`dot-${p.monthKey}`}
                cx={p.cx}
                cy={p.lineY}
                r={p.isLatest || hoveredIdx === p.idx ? 4 : 3.2}
                fill="#C6241E"
                stroke="#FCFBF9"
                strokeWidth="1.2"
              />
            ))}

            {/* Floating Vermilion Callout Badge above active / latest bar */}
            {activePoint &&
              (() => {
                const badgeW = 68;
                const badgeH = 42;
                const clampedCx = Math.max(
                  badgeW / 2 + 4,
                  Math.min(svgW - badgeW / 2 - 4, activePoint.cx),
                );
                const bx = clampedCx - badgeW / 2;
                const by = Math.max(4, activePoint.lineY - badgeH - 12);
                const deltaText =
                  hoveredIdx !== null
                    ? `+${activePoint.newEnrollments} new`
                    : overallGrowthPct !== null && overallGrowthPct > 0
                      ? `+${overallGrowthPct}%`
                      : `${activePoint.newEnrollments} new`;
                return (
                  <g filter="url(#calloutShadow)">
                    <rect
                      x={bx}
                      y={by}
                      width={badgeW}
                      height={badgeH}
                      rx="9"
                      fill="url(#calloutBadgeBg)"
                    />
                    <path
                      d={`M ${clampedCx - 5} ${by + badgeH - 1} L ${clampedCx} ${by + badgeH + 6} L ${clampedCx + 5} ${by + badgeH - 1} Z`}
                      fill="#941511"
                    />
                    <text
                      x={clampedCx}
                      y={by + 19}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      className="text-[15.5px] font-extrabold tabular-nums"
                    >
                      {formatIndianNumber(activePoint.cumulativeStudents)}
                    </text>
                    <text
                      x={clampedCx}
                      y={by + 34}
                      textAnchor="middle"
                      fill="#FCE4E2"
                      className="text-[11px] font-semibold tabular-nums"
                    >
                      {deltaText}
                    </text>
                  </g>
                );
              })()}
          </svg>
        </div>
      )}
    </section>
  );
};
