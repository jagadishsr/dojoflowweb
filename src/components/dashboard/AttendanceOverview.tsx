import React, { useMemo, useState } from 'react';
import { AttendanceDailyPoint, Dojo } from '../../types/domain';
import { EmptyState } from '../ui/EmptyState';
import { SectionCard } from '../ui/SectionCard';
import { SegmentedControl } from '../ui/SegmentedControl';
import {
  formatDateDDMMMYYYY,
  formatIndianNumber,
} from '../../utils/formatters';

interface AttendanceOverviewProps {
  series: AttendanceDailyPoint[];
  dojos: Dojo[];
  selectedDojoId: string;
  onSelectDojo: (dojoId: string) => void;
}

type AttendanceViewMode = '7d' | '14d' | 'by-dojo';

export const AttendanceOverview: React.FC<AttendanceOverviewProps> = ({
  series,
  dojos,
  selectedDojoId,
  onSelectDojo,
}) => {
  const [viewMode, setViewMode] = useState<AttendanceViewMode>('7d');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const visibleSeries = useMemo(() => {
    return viewMode === '7d' ? series.slice(-7) : series;
  }, [series, viewMode]);

  const stats = useMemo(() => {
    const totalAttended = visibleSeries.reduce((acc, d) => acc + d.attended, 0);
    const totalScheduled = visibleSeries.reduce((acc, d) => acc + d.scheduled, 0);
    const avgRate =
      totalScheduled > 0
        ? Math.round((totalAttended / totalScheduled) * 1000) / 10
        : 0;

    const peakDay = visibleSeries.reduce(
      (best, item) => (item.attended > best.attended ? item : best),
      visibleSeries[0] ?? { label: '—', attended: 0, scheduled: 0, shortDay: '' },
    );

    return {
      totalAttended,
      totalScheduled,
      avgRate,
      peakDay,
    };
  }, [visibleSeries]);

  const maxCapacity = useMemo(() => {
    const peak = Math.max(...visibleSeries.map((d) => d.scheduled), 10);
    const step = peak > 120 ? 50 : 20;
    return Math.ceil(peak / step) * step;
  }, [visibleSeries]);

  const gridValues = [0, 0.25, 0.5, 0.75, 1].map((ratio) =>
    Math.round(maxCapacity * ratio),
  );

  const activeHoveredPoint =
    hoveredIndex !== null ? visibleSeries[hoveredIndex] ?? null : null;

  return (
    <SectionCard
      title="Attendance Overview"
      subtitle={
        viewMode === 'by-dojo'
          ? 'Today’s attendance ratio across operating dojos'
          : `Daily check-ins vs. scheduled class capacity (${viewMode === '7d' ? 'last 7 days' : 'last 14 days'})`
      }
      action={
        <SegmentedControl
          ariaLabel="Attendance overview range"
          value={viewMode}
          onChange={(val) => {
            setViewMode(val);
            setHoveredIndex(null);
          }}
          options={[
            { value: '7d', label: '7 Days' },
            { value: '14d', label: '14 Days' },
            { value: 'by-dojo', label: 'By Dojo' },
          ]}
        />
      }
    >
      {viewMode !== 'by-dojo' ? (
        visibleSeries.length === 0 ? (
          <EmptyState
            title="No attendance sessions available"
            description="Daily attendance check-in ratios will appear once attendance sessions are recorded for this scope."
          />
        ) : (
          <div>
            {/* Inline Quantitative Summary Strip */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#EDE8DE] pb-5">
              <div className="flex flex-wrap items-center gap-x-9 gap-y-3">
                <div>
                  <p className="text-[12px] font-medium text-[#787268]">
                    Average Attendance Rate
                  </p>
                  <p className="mt-1 font-display text-[22px] font-bold tracking-[-0.02em] text-[#171614] tabular-nums">
                    {stats.avgRate.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-[12px] font-medium text-[#787268]">
                    Total Check-ins
                  </p>
                  <p className="mt-1 font-display text-[22px] font-bold tracking-[-0.02em] text-[#171614] tabular-nums">
                    {formatIndianNumber(stats.totalAttended)}
                    <span className="ml-1.5 font-mono-tabular text-[13px] font-medium text-[#787268]">
                      / {formatIndianNumber(stats.totalScheduled)}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[12px] font-medium text-[#787268]">
                    Peak Session Day
                  </p>
                  <p className="mt-1.5 text-[15px] font-semibold text-[#171614] tabular-nums">
                    {stats.peakDay.label} · {stats.peakDay.attended} karatekas
                  </p>
                </div>
              </div>

              {/* Quiet Legend */}
              <div className="flex items-center gap-4 text-[12px] font-medium text-[#534F49]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-[2px] bg-[#1E3251]"
                    aria-hidden="true"
                  />
                  Checked in
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-[2px] bg-[#B92922]"
                    aria-hidden="true"
                  />
                  Today
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-[2px] bg-[#EAE4D8]"
                    aria-hidden="true"
                  />
                  Scheduled
                </span>
              </div>
            </div>

            {/* Interactive Precision SVG Chart */}
            <div className="relative">
              {/* Clean Detail Readout Bar */}
              <div className="mb-3 flex min-h-[22px] items-center justify-between text-[13px]">
                {activeHoveredPoint ? (
                  <div className="flex flex-wrap items-center gap-x-2 text-[#171614] tabular-nums">
                    <span className="font-bold">
                      {activeHoveredPoint.shortDay}, {activeHoveredPoint.label}
                    </span>
                    <span className="text-[#C8B598]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-semibold text-[#B92922]">
                      {activeHoveredPoint.attended} attended
                    </span>
                    <span className="text-[#787268]">
                      of {activeHoveredPoint.scheduled} scheduled (
                      {activeHoveredPoint.scheduled > 0
                        ? (
                            (activeHoveredPoint.attended /
                              activeHoveredPoint.scheduled) *
                            100
                          ).toFixed(1)
                        : '0.0'}
                      %)
                    </span>
                  </div>
                ) : (
                  <span className="text-[#787268]">
                    Hover or focus any day bar to inspect check-in ratio
                  </span>
                )}
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 680 236"
                  className="h-[232px] w-full min-w-[460px] select-none"
                  role="img"
                  aria-label="Daily attendance bar chart comparing checked-in karatekas against scheduled class capacity"
                >
                  {/* Horizontal Hairline Gridlines & Y-Axis Labels */}
                  {gridValues.map((val) => {
                    const y = 194 - (val / maxCapacity) * 168;
                    return (
                      <g key={val}>
                        <line
                          x1="44"
                          y1={y}
                          x2="668"
                          y2={y}
                          stroke={val === 0 ? '#CFC7B8' : '#EDE8DE'}
                          strokeWidth="1"
                          strokeDasharray={val === 0 ? undefined : '3 3'}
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

                  {/* Bars */}
                  {visibleSeries.map((point, index) => {
                    const chartWidth = 612;
                    const slotWidth = chartWidth / visibleSeries.length;
                    const barWidth = Math.min(34, Math.max(16, slotWidth * 0.46));
                    const centerX = 52 + slotWidth * index + slotWidth / 2;
                    const x = centerX - barWidth / 2;

                    const scheduledHeight = Math.max(
                      2,
                      (point.scheduled / maxCapacity) * 168,
                    );
                    const attendedHeight = Math.max(
                      2,
                      (point.attended / maxCapacity) * 168,
                    );
                    const scheduledY = 194 - scheduledHeight;
                    const attendedY = 194 - attendedHeight;

                    const isHovered = hoveredIndex === index;
                    const barFill =
                      point.isToday || isHovered ? '#B92922' : '#1E3251';

                    return (
                      <g
                        key={point.dateIso}
                        className="cursor-pointer"
                        tabIndex={0}
                        role="button"
                        aria-label={`${point.label}: ${point.attended} of ${point.scheduled} karatekas attended`}
                        onMouseEnter={() => setHoveredIndex(index)}
                        onMouseLeave={() => setHoveredIndex(null)}
                        onFocus={() => setHoveredIndex(index)}
                        onBlur={() => setHoveredIndex(null)}
                      >
                        {/* Invisible full-column hover target */}
                        <rect
                          x={centerX - slotWidth / 2}
                          y="16"
                          width={slotWidth}
                          height="212"
                          fill="transparent"
                        />

                        {/* Scheduled Capacity Track */}
                        <rect
                          x={x}
                          y={scheduledY}
                          width={barWidth}
                          height={scheduledHeight}
                          rx="2"
                          fill={isHovered ? '#E2DACB' : '#EAE4D8'}
                        />

                        {/* Actual Attended Bar */}
                        <rect
                          x={x}
                          y={attendedY}
                          width={barWidth}
                          height={attendedHeight}
                          rx="2"
                          fill={barFill}
                          opacity={hoveredIndex !== null && !isHovered ? 0.5 : 1}
                        />

                        {/* Value label above hovered or today's bar in 7d mode */}
                        {(isHovered ||
                          (viewMode === '7d' &&
                            point.isToday &&
                            hoveredIndex === null)) && (
                          <text
                            x={centerX}
                            y={scheduledY - 8}
                            textAnchor="middle"
                            fill={
                              point.isToday || isHovered ? '#911E19' : '#171614'
                            }
                            fontSize="11.5"
                            fontWeight="600"
                            style={{
                              fontVariantNumeric: 'tabular-nums',
                              fontFamily: 'var(--font-mono)',
                            }}
                          >
                            {point.attended}
                          </text>
                        )}

                        {/* X-Axis Day Label */}
                        <text
                          x={centerX}
                          y="214"
                          textAnchor="middle"
                          fill={
                            point.isToday || isHovered ? '#171614' : '#787268'
                          }
                          fontSize="11"
                          fontWeight={point.isToday || isHovered ? '700' : '500'}
                        >
                          {(() => {
                            const dayToken =
                              point.label.split(' ')[0] ||
                              point.dateIso.slice(8, 10);
                            return viewMode === '7d'
                              ? point.isToday
                                ? 'Today'
                                : `${point.shortDay} ${dayToken}`
                              : dayToken;
                          })()}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
        )
      ) : dojos.length === 0 ? (
        <EmptyState
          title="No dojos available"
          description="Operating dojo attendance comparisons will appear once dojos are loaded."
        />
      ) : (
        /* Comparative Dojo Breakdown View */
        <div className="space-y-4">
          <div className="flex items-center justify-between text-[12.5px] text-[#787268]">
            <span>
              Click any dojo row to scope the entire dashboard to that branch
            </span>
            <span className="font-mono-tabular">
              Today · {formatDateDDMMMYYYY(new Date())}
            </span>
          </div>

          <div className="divide-y divide-[#EDE8DE] border-t border-[#EDE8DE]">
            {dojos.map((dojo) => {
              let attended = dojo.todayAttended;
              let scheduled = dojo.todayExpected;

              if (scheduled === 0 && series.length > 0) {
                for (let idx = series.length - 1; idx >= 0; idx -= 1) {
                  const branch = series[idx].byDojo[dojo.id];
                  if (branch && branch.scheduled > 0) {
                    attended = branch.attended;
                    scheduled = branch.scheduled;
                    break;
                  }
                }
              }

              const hasData = scheduled > 0;
              const rate = hasData
                ? Math.round((attended / scheduled) * 1000) / 10
                : 0;
              const isSelected = selectedDojoId === dojo.id;

              return (
                <button
                  key={dojo.id}
                  type="button"
                  onClick={() => onSelectDojo(isSelected ? 'all' : dojo.id)}
                  className={`block w-full py-4 text-left transition-colors hover:bg-[#FAF8F4] cursor-pointer ${
                    isSelected ? '-mx-2.5 rounded-md bg-[#FBF1EF]/65 px-2.5' : ''
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[14px] font-semibold text-[#171614]">
                        {dojo.name}
                      </span>
                      <span className="ml-2 text-[12.5px] text-[#787268]">
                        {dojo.leadInstructor}
                      </span>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="font-mono-tabular text-[14px] font-semibold text-[#171614]">
                        {hasData ? `${rate.toFixed(1)}%` : '—'}
                      </span>
                      <span className="ml-2 text-[12.5px] text-[#787268]">
                        {hasData
                          ? `${attended} / ${scheduled}`
                          : 'No sessions recorded'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 h-[5px] w-full overflow-hidden rounded-full bg-[#EDE8DE]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${hasData ? Math.min(100, rate) : 0}%`,
                        backgroundColor: isSelected ? '#B92922' : '#1E3251',
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </SectionCard>
  );
};
