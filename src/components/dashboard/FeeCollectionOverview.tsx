import React from 'react';
import { ArrowRight } from 'lucide-react';
import {
  DashboardFeeSummary,
  NavigationModuleId,
  Organisation,
} from '../../types/domain';
import {
  formatCurrencyAmount,
  formatIndianNumber,
} from '../../utils/formatters';
import { EmptyState } from '../ui/EmptyState';
import { SectionCard } from '../ui/SectionCard';

interface FeeCollectionOverviewProps {
  feeSummary?: DashboardFeeSummary;
  organisation: Organisation;
  selectedDojoId: string;
  onSelectDojo: (dojoId: string) => void;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

/**
 * Dedicated executive Fee Collection Overview panel for the Dashboard.
 * Displays real collected tuition totals, collection ratio progress when target
 * billing is present, settled/pending/overdue receipt counts, and branch totals.
 */
export const FeeCollectionOverview: React.FC<FeeCollectionOverviewProps> = ({
  feeSummary,
  organisation,
  selectedDojoId,
  onSelectDojo,
  onNavigateModule,
}) => {
  const formatMoney = (amount: number) =>
    formatCurrencyAmount(amount, organisation.currencySymbol);

  const hasData =
    Boolean(feeSummary) &&
    (feeSummary!.collected > 0 || feeSummary!.totalReceipts > 0);

  const topBranchMax = Math.max(
    ...(feeSummary?.byDojo.map((b) => Math.max(b.collected, b.expected)) ?? [1]),
    1,
  );

  return (
    <SectionCard
      title="Fee Collection Overview"
      subtitle={
        feeSummary?.billingCycleLabel
          ? `Tuition receipts & branch totals · ${feeSummary.billingCycleLabel}`
          : 'Tuition receipts across operating dojos'
      }
      action={
        <button
          type="button"
          onClick={() => onNavigateModule('fees')}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#171614] hover:text-[#B92922] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Full ledger</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      }
    >
      {!hasData || !feeSummary ? (
        <EmptyState
          title="No fee receipts recorded yet"
          description="Collected tuition totals and branch collection ratios will appear here once payments are recorded."
          actionLabel="Open Fees & Payments"
          onAction={() => onNavigateModule('fees')}
        />
      ) : (
        <div className="space-y-6">
          {/* Primary Collected Figure & Ratio */}
          <div className="border-b border-[#EDE8DE] pb-5">
            <p className="text-[12.5px] font-medium text-[#787268]">
              Total Collected
            </p>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
              <p className="font-display text-[32px] font-bold leading-none tracking-[-0.025em] text-[#171614] sm:text-[34px]">
                {formatMoney(feeSummary.collected)}
              </p>
              {feeSummary.expected > 0 && (
                <span className="font-mono-tabular text-[13.5px] font-semibold text-[#1F6B48]">
                  {feeSummary.collectionRate.toFixed(1)}% of{' '}
                  {formatMoney(feeSummary.expected)}
                </span>
              )}
            </div>

            {feeSummary.expected > 0 && (
              <div
                className="mt-3.5 h-[5px] w-full overflow-hidden rounded-full bg-[#EDE8DE]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-[#1F6B48] transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, feeSummary.collectionRate))}%`,
                  }}
                />
              </div>
            )}

            {/* Receipt Status Breakdown (Clean unboxed typographic stats) */}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] tabular-nums">
              <span>
                <span className="font-semibold text-[#1F6B48]">
                  {formatIndianNumber(feeSummary.settledCount)} Settled
                </span>
              </span>
              <span className="text-[#C8B598]" aria-hidden="true">
                ·
              </span>
              <span>
                <span className="font-semibold text-[#A55A10]">
                  {formatIndianNumber(feeSummary.pendingCount)} Pending
                </span>
              </span>
              <span className="text-[#C8B598]" aria-hidden="true">
                ·
              </span>
              <span>
                <span className="font-semibold text-[#B92922]">
                  {formatIndianNumber(feeSummary.overdueCount)} Overdue
                </span>
              </span>
            </div>
          </div>

          {/* Branch Breakdown */}
          {feeSummary.byDojo.length > 0 && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between text-[12px] font-medium text-[#787268]">
                <span>Collection by dojo branch</span>
                <span className="font-mono-tabular">
                  {feeSummary.totalReceipts} loaded{' '}
                  {feeSummary.totalReceipts === 1 ? 'receipt' : 'receipts'}
                </span>
              </div>

              <div className="space-y-3">
                {feeSummary.byDojo.slice(0, 5).map((branch) => {
                  const isSelected = selectedDojoId === branch.dojoId;
                  const ratio =
                    branch.expected > 0
                      ? Math.min(100, (branch.collected / branch.expected) * 100)
                      : Math.min(100, (branch.collected / topBranchMax) * 100);

                  return (
                    <button
                      key={branch.dojoId}
                      type="button"
                      onClick={() =>
                        onSelectDojo(isSelected ? 'all' : branch.dojoId)
                      }
                      className={`block w-full rounded-md py-1.5 text-left transition-colors hover:bg-[#FAF8F4] cursor-pointer ${
                        isSelected ? '-mx-2 bg-[#FBF1EF]/65 px-2' : ''
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 text-[13.5px]">
                        <span className="truncate font-semibold text-[#171614]">
                          {branch.dojoName}
                        </span>
                        <span className="shrink-0 font-mono-tabular font-semibold text-[#171614]">
                          {formatMoney(branch.collected)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-3">
                        <div className="h-[4px] flex-1 overflow-hidden rounded-full bg-[#EDE8DE]">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(4, ratio)}%`,
                              backgroundColor: isSelected
                                ? '#B92922'
                                : '#1E3251',
                            }}
                          />
                        </div>
                        <span className="shrink-0 font-mono-tabular text-[11.5px] text-[#787268]">
                          {branch.expected > 0
                            ? `${Math.round(ratio)}%`
                            : `${branch.receiptCount} ${branch.receiptCount === 1 ? 'rcpt' : 'rcpts'}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
};
