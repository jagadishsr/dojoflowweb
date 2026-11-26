import React from 'react';
import { ArrowRight } from 'lucide-react';
import { DojoFlowDataMode } from '../../config/env';
import { AdminProfile, NavigationModuleId } from '../../types/domain';
import {
  formatAdminRoleHeading,
  formatWeekdayDDMMMYYYY,
} from '../../utils/formatters';

interface WelcomeHeaderProps {
  admin: AdminProfile;
  selectedDojoId: string;
  selectedDojoName: string;
  dataMode?: DojoFlowDataMode;
  onResetDojoScope: () => void;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

export const WelcomeHeader: React.FC<WelcomeHeaderProps> = ({
  admin,
  selectedDojoId,
  selectedDojoName,
  dataMode = 'demo',
  onResetDojoScope,
  onNavigateModule,
}) => {
  const todayLabel = formatWeekdayDDMMMYYYY(new Date());

  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div className="min-w-0">
        <p className="text-[12.5px] font-medium text-[#7B8190]">
          <span>{todayLabel}</span>
          <span aria-hidden="true"> · </span>
          <span>{selectedDojoName}</span>
          {dataMode === 'demo' && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="font-semibold text-[#971923]">DEMO DATA</span>
            </>
          )}
          {selectedDojoId !== 'all' && (
            <>
              <span aria-hidden="true"> · </span>
              <button
                type="button"
                onClick={onResetDojoScope}
                className="font-semibold text-[#C9212B] hover:text-[#971923] cursor-pointer"
              >
                Show all dojos
              </button>
            </>
          )}
        </p>

        <h1 className="mt-1.5 text-[24px] font-bold tracking-[-0.025em] text-[#20232B] sm:text-[26px]">
          Welcome back, {formatAdminRoleHeading(admin)}
        </h1>

        <p className="mt-1 text-[13.5px] text-[#555B6A]">
          Here is today&apos;s operational overview across attendance, scheduled classes,
          grading boards, and monthly fee collection.
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigateModule('schedules')}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C9212B] px-4 text-[13px] font-semibold text-white hover:bg-[#971923] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>View Schedules</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
