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

const MODULE_ICONS: Record<NavigationModuleId, React.ComponentType<{ className?: string }>> = {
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
    <div className="flex h-full flex-col bg-[#20232B] text-white">
      {/* Brand Lockup */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] px-5">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="text-left focus-visible:outline-white cursor-pointer"
          aria-label="DojoFLOW Web Home"
        >
          <DojoFlowLogo variant="dark" showWebQualifier />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-white/65 hover:bg-white/[0.08] hover:text-white lg:hidden cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav
        aria-label="Primary administration navigation"
        className="flex-1 overflow-y-auto px-3 py-4"
      >
        {SECTION_ORDER.map((group, groupIndex) => {
          const items = NAVIGATION_ITEMS.filter((item) => item.section === group.id);
          return (
            <div
              key={group.id}
              className={groupIndex > 0 ? 'mt-4 border-t border-white/[0.07] pt-4' : ''}
            >
              {group.label && (
                <p className="mb-1.5 px-3 text-[11px] font-medium tracking-[0.02em] text-white/40">
                  {group.label}
                </p>
              )}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = MODULE_ICONS[item.id];
                  const isActive = activeModule === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] tracking-[0.005em] transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-white/[0.11] font-semibold text-white'
                            : 'font-medium text-white/70 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                            isActive
                              ? 'text-[#E33942]'
                              : 'text-white/45 group-hover:text-white/80'
                          }`}
                        />
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Quiet Brand Family Attribution */}
      <div className="shrink-0 border-t border-white/[0.08] px-5 py-3.5">
        <p className="text-[11px] font-semibold tracking-[0.06em] text-white/50">
          CYBEUS FLOW APPS
        </p>
        <p className="mt-0.5 text-[11px] text-white/35">
          Founder &amp; Top Sensei Administration
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[252px] lg:flex-col">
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
            className="fixed inset-0 bg-[#20232B]/45 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-[272px] max-w-[82vw] flex-col shadow-xl">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
};
