import React from 'react';
import { ArrowRight } from 'lucide-react';
import { DojoFlowDataMode } from '../../config/env';
import { AdminProfile, NavigationModuleId } from '../../types/domain';
import {
  formatAdminRoleHeading,
  formatWeekdayDDMMMYYYY,
} from '../../utils/formatters';
import { EnsoMark } from '../ui/EnsoMark';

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
    <section className="relative overflow-hidden rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] px-6 py-7 sm:px-8 sm:py-8">
      {/* Subtle Architectural Ensō Brushstroke Motif */}
      <div
        className="pointer-events-none absolute -right-6 -top-8 hidden opacity-[0.07] md:block"
        aria-hidden="true"
      >
        <EnsoMark
          className="h-44 w-44"
          strokeColor="#171614"
          accentColor="#B92922"
          showAccentDot
        />
      </div>

      <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div className="min-w-0 max-w-2xl">
          <p className="text-[13px] font-medium text-[#787268]">
            <span>{todayLabel}</span>
            <span aria-hidden="true"> · </span>
            <span className="text-[#534F49]">{selectedDojoName}</span>
            {dataMode === 'demo' && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-semibold text-[#911E19]">
                  Demo Preview
                </span>
              </>
            )}
            {selectedDojoId !== 'all' && (
              <>
                <span aria-hidden="true"> · </span>
                <button
                  type="button"
                  onClick={onResetDojoScope}
                  className="font-semibold text-[#B92922] hover:text-[#911E19] cursor-pointer"
                >
                  Show all dojos
                </button>
              </>
            )}
          </p>

          <h1 className="mt-2 font-display text-[28px] font-bold leading-[1.18] tracking-[-0.02em] text-[#171614] sm:text-[34px]">
            Welcome back, {formatAdminRoleHeading(admin)}
          </h1>

          <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#534F49]">
            Today&apos;s operational overview across dojo attendance, scheduled
            classes, grading boards, and monthly tuition collection.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigateModule('schedules')}
            className="inline-flex h-11 items-center gap-2 rounded-md bg-[#B92922] px-5 text-[13.5px] font-semibold text-white hover:bg-[#911E19] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>View Schedules</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
