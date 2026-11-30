import React from 'react';
import { Check, Clock, PieChart, X } from 'lucide-react';
import {
  AttendanceDailyPoint,
  AttendanceSummaryMetrics,
  Dojo,
} from '../../types/domain';
import { formatIndianNumber } from '../../utils/formatters';

interface AttendanceOverviewProps {
  series: AttendanceDailyPoint[];
  attendanceSummary?: AttendanceSummaryMetrics;
  dojos: Dojo[];
  selectedDojoId: string;
  onSelectDojo: (dojoId: string) => void;
}

export const AttendanceOverview: React.FC<AttendanceOverviewProps> = ({
  series,
  attendanceSummary,
}) => {
  // Derive genuine fallback summary from series if explicit attendanceSummary wasn't supplied
  const derivedPresent = series.reduce((acc, p) => acc + p.attended, 0);
  const derivedScheduled = series.reduce((acc, p) => acc + p.scheduled, 0);
  const derivedAbsent = Math.max(0, derivedScheduled - derivedPresent);

  const summary: AttendanceSummaryMetrics = attendanceSummary ?? {
    ratePercent:
      derivedScheduled > 0
        ? Math.round((derivedPresent / derivedScheduled) * 100)
        : 0,
    presentCount: derivedPresent,
    lateCount: null,
    absentCount: derivedAbsent,
    totalRecords: derivedScheduled,
  };

  const hasData = summary.totalRecords > 0;
  const clampedRate = Math.max(0, Math.min(100, summary.ratePercent));

  // SVG circular progress ring geometry (matches thick crimson ring in reference)
  const size = 146;
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clampedRate / 100);

  return (
    <section
      aria-label="Attendance This Month"
      className="dashboard-card flex h-full flex-col justify-between rounded-2xl p-4.5 sm:p-5"
    >
      {/* Card Header */}
      <div className="flex items-center gap-2.5">
        <PieChart
          className="h-[20px] w-[20px] shrink-0 text-[#B9211D]"
          strokeWidth={2.4}
        />
        <h2 className="text-[17px] font-extrabold tracking-[-0.015em] text-[#141312]">
          Attendance{' '}
          <span className="text-[13px] font-medium text-[#5A554E]">
            (This Month)
          </span>
        </h2>
      </div>

      {/* Ring + Breakdown Body */}
      {!hasData ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <p className="text-[14px] font-bold text-[#141312]">
            No attendance recorded yet
          </p>
          <p className="mt-1 max-w-xs text-[12.5px] text-[#7A746B]">
            Monthly attendance ring and breakdown will populate once class
            check-ins are submitted.
          </p>
        </div>
      ) : (
        <div className="mt-3 flex flex-1 flex-col items-center justify-between gap-3.5 sm:flex-row">
          {/* Left Vermilion Circular Progress Ring */}
          <div className="relative flex h-[146px] w-[146px] shrink-0 items-center justify-center">
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              className="-rotate-90"
              role="img"
              aria-label={`${clampedRate}% class attendance`}
            >
              <defs>
                <linearGradient
                  id="attendanceCrimsonRing"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#CC2720" />
                  <stop offset="100%" stopColor="#9C1612" />
                </linearGradient>
              </defs>
              {/* Soft warm track */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#EAE3D7"
                strokeWidth={strokeWidth}
              />
              {/* Active crimson arc */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="url(#attendanceCrimsonRing)"
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[32px] font-extrabold leading-none tracking-[-0.03em] text-[#0E0D0C] tabular-nums">
                {clampedRate}%
              </span>
              <span className="mt-1 text-[10px] font-semibold text-[#4A4640]">
                Class Attendance
              </span>
            </div>
          </div>

          {/* Right Warm-Ivory Present / Late / Absent Breakdown Panel */}
          <div className="w-full min-w-[162px] flex-1 rounded-xl border border-[#EDE6DA] bg-[#F5F1E9] px-3.5 py-0.5">
            <div className="divide-y divide-[#E7E0D3]">
              {/* Present */}
              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full bg-[#248A3D] text-white">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  <span className="text-[13px] font-semibold text-[#1E1D1B]">
                    Present
                  </span>
                </div>
                <span className="text-[14px] font-extrabold text-[#141312] tabular-nums">
                  {formatIndianNumber(summary.presentCount)}
                </span>
              </div>

              {/* Late (renders — honestly in Live API when AttendanceSessionDto does not track late arrivals) */}
              <div
                className="flex items-center justify-between gap-3 py-2.5"
                title={
                  summary.lateCount === null
                    ? 'Late arrival tracking is not returned by the live attendance API'
                    : undefined
                }
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full bg-[#E1A818] text-white">
                    <Clock className="h-3 w-3" strokeWidth={2.8} />
                  </span>
                  <span className="text-[13px] font-semibold text-[#1E1D1B]">
                    Late
                  </span>
                </div>
                <span className="text-[14px] font-extrabold text-[#141312] tabular-nums">
                  {summary.lateCount !== null
                    ? formatIndianNumber(summary.lateCount)
                    : '—'}
                </span>
              </div>

              {/* Absent */}
              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full bg-[#C8251F] text-white">
                    <X className="h-3 w-3" strokeWidth={3} />
                  </span>
                  <span className="text-[13px] font-semibold text-[#1E1D1B]">
                    Absent
                  </span>
                </div>
                <span className="text-[14px] font-extrabold text-[#141312] tabular-nums">
                  {formatIndianNumber(summary.absentCount)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
