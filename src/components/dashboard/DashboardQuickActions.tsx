import React from 'react';
import {
  Calendar,
  CalendarCheck,
  CreditCard,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { DojoFlowDataMode } from '../../config/env';
import { NavigationModuleId } from '../../types/domain';
import { BeltMiniIcon } from '../ui/MartialArtsIcons';

interface DashboardQuickActionsProps {
  dataMode?: DojoFlowDataMode;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

interface QuickActionDef {
  id: string;
  label: string;
  targetModule: NavigationModuleId;
  icon: React.ComponentType<{ className?: string }>;
}

const QUICK_ACTIONS: QuickActionDef[] = [
  {
    id: 'add-student',
    label: 'Add Student',
    targetModule: 'students',
    icon: UserPlus,
  },
  {
    id: 'mark-attendance',
    label: 'Mark Attendance',
    targetModule: 'attendance',
    icon: CalendarCheck,
  },
  {
    id: 'schedule-class',
    label: 'Schedule Class',
    targetModule: 'schedules',
    icon: Calendar,
  },
  {
    id: 'record-grading',
    label: 'Record Grading',
    targetModule: 'grading',
    icon: BeltMiniIcon,
  },
  {
    id: 'collect-fees',
    label: 'Collect Fees',
    targetModule: 'fees',
    icon: CreditCard,
  },
  {
    id: 'create-event',
    label: 'Create Event',
    targetModule: 'events',
    icon: Trophy,
  },
];

export const DashboardQuickActions: React.FC<DashboardQuickActionsProps> = ({
  onNavigateModule,
}) => {
  return (
    <section
      aria-label="Quick Actions"
      className="dashboard-card overflow-hidden rounded-2xl p-2 sm:p-2.5"
    >
      <div className="flex flex-col items-stretch gap-2.5 lg:flex-row">
        {/* Left Slanted Vermilion Ribbon matching the approved reference */}
        <div className="quick-actions-ribbon relative flex shrink-0 items-center rounded-xl bg-gradient-to-br from-[#C4241E] via-[#A91B16] to-[#83120E] px-6 py-4 text-white shadow-[0_6px_16px_rgba(185,33,29,0.28)] lg:w-[152px] lg:rounded-r-none lg:pr-8">
          <p className="text-[15.5px] font-extrabold leading-[1.2] tracking-[-0.01em]">
            Quick
            <br className="hidden lg:inline" />{' '}
            Actions
          </p>
        </div>

        {/* Six Horizontal Elevated White Action Buttons */}
        <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => onNavigateModule(action.targetModule)}
                className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-[#ECE5D9] bg-[#FFFFFF] px-3 py-3.5 text-center shadow-[0_3px_10px_rgba(24,20,16,0.04)] transition-all hover:-translate-y-[1px] hover:border-[#D9CEBC] hover:shadow-[0_7px_18px_rgba(24,20,16,0.08)] cursor-pointer"
              >
                <Icon className="h-[24px] w-[24px] text-[#B9211D] transition-transform duration-200 group-hover:scale-105" />
                <span className="text-[12.5px] font-bold tracking-[-0.005em] text-[#141312] whitespace-nowrap">
                  {action.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
