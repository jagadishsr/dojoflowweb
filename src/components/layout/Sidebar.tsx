import React, { useEffect } from 'react';
import {
  Award,
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  Megaphone,
  Settings,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { NavigationModuleId } from '../../types/domain';
import { DojoFlowLogo } from '../ui/DojoFlowLogo';

interface SidebarProps {
  activeModule: NavigationModuleId;
  onSelectModule: (moduleId: NavigationModuleId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const MODULE_ICONS: Record<
  NavigationModuleId,
  React.ComponentType<{ className?: string }>
> = {
  dashboard: LayoutDashboard,
  dojos: Building2,
  students: Users,
  instructors: ShieldCheck,
  schedules: CalendarClock,
  attendance: ClipboardCheck,
  fees: CreditCard,
  grading: Award,
  events: Trophy,
  announcements: Megaphone,
  reports: BarChart3,
  settings: Settings,
};

const SECTION_ORDER: Array<{
  id: 'core' | 'operations' | 'progression' | 'administration';
  label?: string;
}> = [
  { id: 'core' },
  { id: 'operations', label: 'Daily Operations' },
  { id: 'progression', label: 'Progression & Events' },
  { id: 'administration', label: 'Administration' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  mobileOpen,
  onCloseMobile,
}) => {
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleNavClick = (moduleId: NavigationModuleId) => {
    onSelectModule(moduleId);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#171614] text-[#FAF8F4]">
      {/* Brand Lockup */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#C8B598]/15 px-6">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="text-left focus-visible:outline-[#FAF8F4] cursor-pointer"
          aria-label="DojoFLOW Web Home"
        >
          <DojoFlowLogo variant="dark" showWebQualifier />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="flex h-9 w-9 items-center justify-center rounded-md text-[#C8B598]/70 hover:bg-[#23211E] hover:text-[#FAF8F4] lg:hidden cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav
        aria-label="Primary administration navigation"
        className="flex-1 overflow-y-auto px-3.5 py-5"
      >
        {SECTION_ORDER.map((group, groupIndex) => {
          const items = NAVIGATION_ITEMS.filter(
            (item) => item.section === group.id,
          );
          return (
            <div
              key={group.id}
              className={
                groupIndex > 0
                  ? 'mt-5 border-t border-[#C8B598]/12 pt-5'
                  : ''
              }
            >
              {group.label && (
                <p className="mb-2 px-3 text-[11.5px] font-medium tracking-[0.03em] text-[#C8B598]/60">
                  {group.label}
                </p>
              )}
              <ul className="space-y-1">
                {items.map((item) => {
                  const Icon = MODULE_ICONS[item.id];
                  const isActive = activeModule === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`group flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-[14px] tracking-[0.005em] transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#26231F] font-semibold text-[#FAF8F4] shadow-[inset_0_0_0_1px_rgba(200,181,152,0.14)]'
                            : 'font-medium text-[#D6D0C5]/75 hover:bg-[#211F1C] hover:text-[#FAF8F4]'
                        }`}
                      >
                        <Icon
                          className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                            isActive
                              ? 'text-[#E0433B]'
                              : 'text-[#C8B598]/50 group-hover:text-[#FAF8F4]/85'
                          }`}
                        />
                        <span className="truncate whitespace-nowrap">
                          {item.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Quiet Brand Family Colophon */}
      <div className="shrink-0 border-t border-[#C8B598]/14 px-6 py-4">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-[#C8B598]/65">
          CYBEUS FLOW APPS
        </p>
        <p className="mt-0.5 text-[11.5px] text-[#FAF8F4]/40">
          Founder &amp; Top Sensei Administration
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[264px] lg:flex-col lg:border-r lg:border-[#2A2621]">
        {navContent}
      </aside>

      {/* Tablet / Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#171614]/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-[280px] max-w-[84vw] flex-col shadow-2xl">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
};
