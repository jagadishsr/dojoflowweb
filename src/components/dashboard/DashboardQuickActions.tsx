import React from 'react';
import {
  ArrowUpRight,
  Building2,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  Users,
} from 'lucide-react';
import { DojoFlowDataMode } from '../../config/env';
import { NavigationModuleId } from '../../types/domain';

interface DashboardQuickActionsProps {
  dataMode?: DojoFlowDataMode;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

const QUICK_ACTIONS: Array<{
  id: NavigationModuleId;
  label: string;
  captionLive: string;
  captionDemo: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'students',
    label: 'Student Roster',
    captionLive: 'Register & manage profiles',
    captionDemo: 'Inspect student records',
    icon: Users,
  },
  {
    id: 'attendance',
    label: 'Mark Attendance',
    captionLive: 'Record daily check-ins',
    captionDemo: 'Review session logs',
    icon: ClipboardCheck,
  },
  {
    id: 'fees',
    label: 'Fee Collection',
    captionLive: 'Log tuition receipts',
    captionDemo: 'Inspect fee ledger',
    icon: CreditCard,
  },
  {
    id: 'schedules',
    label: 'Class Schedules',
    captionLive: 'Manage weekly batches',
    captionDemo: 'View weekly timetable',
    icon: CalendarClock,
  },
  {
    id: 'dojos',
    label: 'Dojo Branches',
    captionLive: 'Configure branch dojos',
    captionDemo: 'Inspect branch directory',
    icon: Building2,
  },
];

/**
 * Spacious architectural Quick Actions bar beneath the primary KPI ledger.
 * Every button navigates directly to a real, wired module workflow without
 * cluttering the top header or duplicating sidebar controls.
 */
export const DashboardQuickActions: React.FC<DashboardQuickActionsProps> = ({
  dataMode = 'demo',
  onNavigateModule,
}) => {
  return (
    <section aria-label="Quick administration actions">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-[#171614]">
          Quick Actions
        </h2>
        <span className="text-[12.5px] text-[#787268]">
          {dataMode === 'api'
            ? 'Direct access to live administration workflows'
            : 'Read-only preview navigation across portal modules'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onNavigateModule(action.id)}
              className="group flex items-center justify-between gap-3 rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] px-4.5 py-4 text-left transition-all duration-150 hover:border-[#CFC7B8] hover:bg-[#FAF8F4] cursor-pointer"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#EDE8DE] bg-[#FAF8F4] text-[#171614] transition-colors group-hover:border-[#EBC4BF] group-hover:bg-[#FBF1EF] group-hover:text-[#B92922]"
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-[#171614] whitespace-nowrap">
                    {action.label}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-[#787268]">
                    {dataMode === 'api'
                      ? action.captionLive
                      : action.captionDemo}
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#A49C90] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#B92922]" />
            </button>
          );
        })}
      </div>
    </section>
  );
};
