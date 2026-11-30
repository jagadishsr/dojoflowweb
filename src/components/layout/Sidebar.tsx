import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  Calendar,
  CalendarCheck,
  Home,
  MapPin,
  Settings,
  Trophy,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { NavigationModuleId } from '../../types/domain';
import { BeltMiniIcon } from '../ui/MartialArtsIcons';

interface SidebarProps {
  activeModule: NavigationModuleId;
  onSelectModule: (moduleId: NavigationModuleId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface SidebarNavEntry {
  key: string;
  moduleId: NavigationModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MAIN_NAV_ITEMS: SidebarNavEntry[] = [
  { key: 'dashboard', moduleId: 'dashboard', label: 'Dashboard', icon: Home },
  { key: 'students', moduleId: 'students', label: 'Students', icon: Users },
  {
    key: 'instructors',
    moduleId: 'instructors',
    label: 'Instructors',
    icon: UserCheck,
  },
  {
    key: 'attendance',
    moduleId: 'attendance',
    label: 'Attendance',
    icon: CalendarCheck,
  },
  {
    key: 'schedules',
    moduleId: 'schedules',
    label: 'Schedule',
    icon: Calendar,
  },
  {
    key: 'grading',
    moduleId: 'grading',
    label: 'Grading',
    icon: BeltMiniIcon,
  },
  { key: 'events', moduleId: 'events', label: 'Events', icon: Trophy },
  {
    key: 'fees',
    moduleId: 'fees',
    label: 'Fees & Payments',
    icon: Wallet,
  },
  { key: 'reports', moduleId: 'reports', label: 'Reports', icon: BarChart3 },
];

const SETUP_NAV_ITEMS: SidebarNavEntry[] = [
  {
    key: 'organisation',
    moduleId: 'settings',
    label: 'Organisation',
    icon: Building2,
  },
  {
    key: 'dojos',
    moduleId: 'dojos',
    label: 'Dojos / Branches',
    icon: MapPin,
  },
  {
    key: 'settings',
    moduleId: 'settings',
    label: 'Settings',
    icon: Settings,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  mobileOpen,
  onCloseMobile,
}) => {
  // Distinguish Organisation vs Settings when both map to the settings administration view
  const [preferredSettingsKey, setPreferredSettingsKey] = useState<
    'organisation' | 'settings'
  >('settings');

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

  const handleNavClick = (entry: SidebarNavEntry) => {
    if (entry.key === 'organisation' || entry.key === 'settings') {
      setPreferredSettingsKey(entry.key);
    }
    onSelectModule(entry.moduleId);
    onCloseMobile();
  };

  const isEntryActive = (entry: SidebarNavEntry): boolean => {
    if (entry.moduleId === 'settings') {
      return activeModule === 'settings' && preferredSettingsKey === entry.key;
    }
    return activeModule === entry.moduleId;
  };

  const renderNavItem = (entry: SidebarNavEntry) => {
    const Icon = entry.icon;
    const isActive = isEntryActive(entry);
    return (
      <li key={entry.key}>
        <button
          type="button"
          onClick={() => handleNavClick(entry)}
          aria-current={isActive ? 'page' : undefined}
          className={`group flex w-full items-center gap-3 rounded-[10px] px-3.5 py-[8px] text-[13.5px] transition-all cursor-pointer ${
            isActive
              ? 'bg-gradient-to-r from-[#C6241E] via-[#B41E1A] to-[#981713] font-bold text-white shadow-[0_6px_16px_rgba(185,33,29,0.42)] ring-1 ring-white/15'
              : 'font-medium text-[#E5E0D7]/90 hover:bg-white/[0.06] hover:text-white'
          }`}
        >
          <Icon
            className={`h-[17px] w-[17px] shrink-0 transition-colors ${
              isActive
                ? 'text-white'
                : 'text-[#EAE5DC]/85 group-hover:text-white'
            }`}
          />
          <span className="truncate whitespace-nowrap tracking-[0.005em]">
            {entry.label}
          </span>
        </button>
      </li>
    );
  };

  const navContent = (
    <div className="sidebar-charcoal relative flex h-full flex-col overflow-hidden text-[#FAF8F4]">
      {/* Mobile Close Button */}
      <button
        type="button"
        onClick={onCloseMobile}
        className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-md text-[#C8B598]/75 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
        aria-label="Close navigation menu"
      >
        <X className="h-4.5 w-4.5" />
      </button>

      {/* Top Centered Martial Arts Brand Lockup */}
      <div className="relative z-10 shrink-0 px-4 pt-5 pb-4 text-center">
        <button
          type="button"
          onClick={() => {
            onSelectModule('dashboard');
            onCloseMobile();
          }}
          className="group mx-auto flex flex-col items-center focus-visible:outline-white cursor-pointer"
          aria-label="DojoFLOW Martial Arts Management System Home"
        >
          <div className="relative flex h-[78px] w-[78px] items-center justify-center overflow-hidden rounded-full">
            <img
              src="/src/assets/images/dojoflow_emblem_kick_1796017547367.jpg"
              alt="DojoFLOW Karate Emblem"
              className="h-[88px] w-[88px] max-w-none object-cover mix-blend-lighten transition-transform duration-300 group-hover:scale-105"
            />
          </div>
          <div className="mt-1 flex items-start justify-center leading-none">
            <span className="text-[25px] font-extrabold italic tracking-[-0.025em] text-white">
              DojoFLOW
            </span>
            <span className="ml-0.5 mt-0.5 text-[10px] font-bold text-[#D6D0C5]/85">
              ®
            </span>
          </div>
          <p className="mt-1.5 text-[8.5px] font-semibold uppercase leading-[1.4] tracking-[0.21em] text-[#DDD7CC]/80">
            MARTIAL ARTS
            <br />
            MANAGEMENT SYSTEM
          </p>
        </button>
      </div>

      {/* Primary Navigation */}
      <nav
        aria-label="Primary administration navigation"
        className="relative z-10 flex-1 overflow-y-auto px-3 pb-4"
      >
        <div>
          <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#C8C0B4]/75">
            MAIN
          </p>
          <ul className="space-y-0.5">{MAIN_NAV_ITEMS.map(renderNavItem)}</ul>
        </div>

        <div className="mt-4">
          <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#C8C0B4]/75">
            SETUP
          </p>
          <ul className="space-y-0.5">{SETUP_NAV_ITEMS.map(renderNavItem)}</ul>
        </div>
      </nav>

      {/* Bottom Japanese Pagoda & Misty Mountains Ink-Wash Artwork */}
      <div
        className="pointer-events-none relative mt-auto h-[148px] w-full shrink-0 select-none overflow-hidden"
        aria-hidden="true"
      >
        <img
          src="/src/assets/images/dojoflow_sidebar_pagoda_1796017547217.jpg"
          alt=""
          className="h-full w-full object-cover object-bottom opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#181716] via-[#181716]/45 to-transparent" />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Full-Height Sticky Sidebar */}
      <aside className="sidebar-charcoal hidden lg:flex lg:w-[236px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#2B2927]">
        <div className="sticky top-0 flex h-screen w-full flex-col">
          {navContent}
        </div>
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
            className="fixed inset-0 bg-[#171614]/55 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-[256px] max-w-[84vw] flex-col shadow-2xl">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
};
