import React from 'react';
import { Calendar } from 'lucide-react';
import {
  DashboardFeeSummary,
  NavigationModuleId,
  Organisation,
} from '../../types/domain';
import { formatIndianNumber } from '../../utils/formatters';

interface FeeCollectionOverviewProps {
  feeSummary?: DashboardFeeSummary;
  organisation: Organisation;
  selectedDojoId: string;
  onSelectDojo: (dojoId: string) => void;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

export const FeeCollectionOverview: React.FC<FeeCollectionOverviewProps> = ({
  feeSummary,
  organisation,
  onNavigateModule,
}) => {
  const hasSummary =
    Boolean(feeSummary) &&
    ((feeSummary?.expected ?? 0) > 0 ||
      (feeSummary?.collected ?? 0) > 0 ||
      (feeSummary?.totalReceipts ?? 0) > 0);

  let collectedPct = 0;
  let pendingPct = 0;
  let overduePct = 0;

  if (feeSummary && hasSummary) {
    if (feeSummary.expected > 0) {
      collectedPct = Math.max(
        0,
        Math.min(100, Math.round((feeSummary.collected / feeSummary.expected) * 100)),
      );
      const remaining = Math.max(0, 100 - collectedPct);
      const unpaidReceipts = feeSummary.pendingCount + feeSummary.overdueCount;
      if (remaining > 0 && unpaidReceipts > 0) {
        overduePct = Math.round(
          (remaining * feeSummary.overdueCount) / unpaidReceipts,
        );
        pendingPct = Math.max(0, remaining - overduePct);
      } else {
        pendingPct = remaining;
        overduePct = 0;
      }
    } else if (feeSummary.totalReceipts > 0) {
      collectedPct = Math.round(
        (feeSummary.settledCount / feeSummary.totalReceipts) * 100,
      );
      overduePct = Math.round(
        (feeSummary.overdueCount / feeSummary.totalReceipts) * 100,
      );
      pendingPct = Math.max(0, 100 - collectedPct - overduePct);
    }
  }

  // Multi-segment circular donut geometry
  const size = 166;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const collectedLen = (collectedPct / 100) * circumference;
  const pendingLen = (pendingPct / 100) * circumference;
  const overdueLen = (overduePct / 100) * circumference;

  const collectedOffset = 0;
  const pendingOffset = -collectedLen;
  const overdueOffset = -(collectedLen + pendingLen);

  const currencySymbol = organisation.currencySymbol || '₹';

  return (
    <section
      aria-label="Fees Collection This Month"
      className="dashboard-card flex h-full flex-col justify-between rounded-2xl p-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigateModule('fees')}
          className="group flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="relative flex h-[22px] w-[22px] shrink-0 items-center justify-center text-[#B9211D]">
            <Calendar className="h-[20px] w-[20px]" strokeWidth={2.4} />
          </span>
          <h2 className="text-[17px] font-extrabold tracking-[-0.015em] text-[#141312] group-hover:text-[#B9211D] transition-colors">
            Fees Collection{' '}
            <span className="text-[13px] font-medium text-[#5A554E]">
              (This Month)
            </span>
          </h2>
        </button>
      </div>

      {!hasSummary || !feeSummary ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <p className="text-[14px] font-bold text-[#141312]">
            No fee records for this cycle
          </p>
          <p className="mt-1 max-w-xs text-[12.5px] text-[#7A746B]">
            Monthly fee collection progress will appear here once invoices or
            receipts are recorded.
          </p>
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col items-center justify-between gap-4 sm:flex-row">
          {/* Left Multi-Segment Circular Donut */}
          <button
            type="button"
            onClick={() => onNavigateModule('fees')}
            className="relative flex h-[166px] w-[166px] shrink-0 items-center justify-center rounded-full cursor-pointer focus-visible:outline-[#B9211D]"
            aria-label={`${currencySymbol} ${formatIndianNumber(feeSummary.collected)} collected (${collectedPct}%)`}
          >
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              className="-rotate-90"
            >
              <defs>
                <linearGradient
                  id="feesCrimsonDonut"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#CC2620" />
                  <stop offset="100%" stopColor="#8E1410" />
                </linearGradient>
              </defs>

              {/* Soft warm inner disk matching reference */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius - strokeWidth / 2}
                fill="#EFECE5"
              />

              {/* Base neutral track */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#E4E1DB"
                strokeWidth={strokeWidth}
              />

              {/* Overdue segment (light warm gray) */}
              {overdueLen > 0 && (
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke="#E3DFD8"
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${overdueLen} ${circumference}`}
                  strokeDashoffset={overdueOffset}
                  strokeLinecap="butt"
                />
              )}

              {/* Pending segment (mid gray) */}
              {pendingLen > 0 && (
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke="#B8B6B2"
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${pendingLen} ${circumference}`}
                  strokeDashoffset={pendingOffset}
                  strokeLinecap="butt"
                />
              )}

              {/* Collected segment (rich vermilion crimson) */}
              {collectedLen > 0 && (
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke="url(#feesCrimsonDonut)"
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${collectedLen} ${circumference}`}
                  strokeDashoffset={collectedOffset}
                  strokeLinecap="butt"
                />
              )}
            </svg>

            {/* Centered Amount & Sublabel */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <span className="text-[18.5px] font-extrabold leading-tight tracking-[-0.025em] text-[#0E0D0C] tabular-nums">
                {currencySymbol} {formatIndianNumber(feeSummary.collected)}
              </span>
              <span className="mt-0.5 text-[11px] font-semibold text-[#4A4640]">
                Collected
              </span>
            </div>
          </button>

          {/* Right Warm-Ivory Breakdown Panel */}
          <div className="w-full min-w-[162px] flex-1 rounded-xl border border-[#EDE6DA] bg-[#F5F1E9] px-4 py-1">
            <div className="divide-y divide-[#E7E0D3]">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 shrink-0 rounded-[3px] bg-[#C4221C]"
                    aria-hidden="true"
                  />
                  <span className="text-[13.5px] font-semibold text-[#1E1D1B]">
                    Collected
                  </span>
                </div>
                <span className="text-[14.5px] font-extrabold text-[#141312] tabular-nums">
                  {collectedPct}%
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 shrink-0 rounded-[3px] bg-[#BDBBB7]"
                    aria-hidden="true"
                  />
                  <span className="text-[13.5px] font-semibold text-[#1E1D1B]">
                    Pending
                  </span>
                </div>
                <span className="text-[14.5px] font-extrabold text-[#141312] tabular-nums">
                  {pendingPct}%
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 shrink-0 rounded-[3px] bg-[#DDDAD4]"
                    aria-hidden="true"
                  />
                  <span className="text-[13.5px] font-semibold text-[#1E1D1B]">
                    Overdue
                  </span>
                </div>
                <span className="text-[14.5px] font-extrabold text-[#141312] tabular-nums">
                  {overduePct}%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
