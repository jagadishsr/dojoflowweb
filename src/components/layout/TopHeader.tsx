import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  HelpCircle,
  LogOut,
  Megaphone,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { DojoFlowDataMode } from '../../config/env';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { SessionOrganizationSummary } from '../../types/api';
import {
  AdminProfile,
  Dojo,
  NavigationModuleId,
  NotificationItem,
  Organisation,
} from '../../types/domain';
import { formatIndianNumber } from '../../utils/formatters';

interface TopHeaderProps {
  organisation: Organisation;
  activeModuleLabel: string;
  dataMode?: DojoFlowDataMode;
  dojos: Dojo[];
  selectedDojoId: string;
  onSelectDojo: (dojoId: string) => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
  adminProfiles: AdminProfile[];
  currentAdmin: AdminProfile;
  onSwitchAdminProfile: (adminId: string) => void;
  onOpenMobileMenu: () => void;
  organisations?: SessionOrganizationSummary[];
  activeOrgId?: string;
  onSelectOrganisation?: (orgId: string) => void;
  onSignOut?: () => void;
  onOpenLiveSignIn?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  organisation,
  dataMode = 'demo',
  dojos,
  selectedDojoId,
  onSelectDojo,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNavigateModule,
  adminProfiles,
  currentAdmin,
  onSwitchAdminProfile,
  onOpenMobileMenu,
  organisations = [],
  activeOrgId = '',
  onSelectOrganisation,
  onSignOut,
  onOpenLiveSignIn,
}) => {
  const [openMenu, setOpenMenu] = useState<
    'dojo' | 'notifications' | 'help' | 'profile' | 'search' | null
  >(null);
  const [searchQuery, setSearchQuery] = useState('');
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const isDojoArchived = (dojo: Dojo) =>
    dojo.apiStatus === 'inactive' || dojo.status === 'Inactive';

  const unreadCount = notifications.filter((n) => !n.read).length;
  const selectedDojo = dojos.find((d) => d.id === selectedDojoId);
  const dojoSelectorLabel = selectedDojo
    ? isDojoArchived(selectedDojo)
      ? `${selectedDojo.shortName || selectedDojo.name} (Archived)`
      : selectedDojo.shortName || selectedDojo.name
    : `All Dojos (${dojos.length})`;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!normalizedQuery) {
      return {
        dojos: dojos.slice(0, 4),
        modules: NAVIGATION_ITEMS.filter((m) => m.id !== 'dashboard').slice(
          0,
          5,
        ),
      };
    }

    return {
      dojos: dojos
        .filter(
          (d) =>
            d.name.toLowerCase().includes(normalizedQuery) ||
            d.code.toLowerCase().includes(normalizedQuery) ||
            d.cityArea.toLowerCase().includes(normalizedQuery) ||
            d.leadInstructor.toLowerCase().includes(normalizedQuery),
        )
        .slice(0, 5),
      modules: NAVIGATION_ITEMS.filter(
        (m) =>
          m.label.toLowerCase().includes(normalizedQuery) ||
          m.description.toLowerCase().includes(normalizedQuery),
      ).slice(0, 6),
    };
  }, [dojos, normalizedQuery]);

  const toggleMenu = (
    target: 'dojo' | 'notifications' | 'help' | 'profile',
  ) => {
    setOpenMenu((prev) => (prev === target ? null : target));
  };

  const roleSubtitle =
    currentAdmin.role === 'Founder'
      ? 'Founder & Chief Instructor'
      : currentAdmin.rank && currentAdmin.rank !== currentAdmin.role
        ? `${currentAdmin.role} · ${currentAdmin.rank}`
        : currentAdmin.role;

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-20 flex h-[68px] shrink-0 items-center justify-between gap-4 border-b border-[#E6DFD2] bg-[#F5F0E8]/95 px-4 backdrop-blur-sm sm:px-7 lg:px-8"
    >
      {/* Left Zone: Mobile menu button + Pill Search Bar */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DFD8CB] bg-[#FAF8F4] text-[#141312] hover:border-[#141312] lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Functional Search Bar matching the approved reference */}
        <div className="relative w-full max-w-[390px]">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#45413C]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setOpenMenu('search')}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setOpenMenu('search');
            }}
            placeholder="Search students, instructors, dojos..."
            aria-label="Search students, instructors, dojos, or modules"
            className="h-[42px] w-full rounded-full border border-[#DFD8CB] bg-[#F1ECE3]/85 pl-11 pr-9 text-[13.5px] font-medium text-[#141312] placeholder:text-[#7A746B] hover:border-[#CFC6B6] focus:border-[#B9211D] focus:bg-[#FCFBF9] focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#7A746B] hover:bg-[#E5DEC9] hover:text-[#141312] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {openMenu === 'search' && (
            <div className="absolute left-0 right-0 mt-2 overflow-hidden rounded-2xl border border-[#E6DFD2] bg-[#FCFBF9] shadow-[0_14px_34px_rgba(24,20,16,0.12)]">
              <div className="max-h-[340px] overflow-y-auto p-2">
                {searchResults.modules.length > 0 && (
                  <div className="mb-1.5">
                    <p className="px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#7A746B]">
                      Navigate Modules
                    </p>
                    {searchResults.modules.map((mod) => (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => {
                          onNavigateModule(mod.id);
                          setSearchQuery('');
                          setOpenMenu(null);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-[#141312] hover:bg-[#F4EFE6] cursor-pointer"
                      >
                        <span>{mod.label}</span>
                        <span className="truncate pl-3 text-[11.5px] font-normal text-[#7A746B]">
                          Open module
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.dojos.length > 0 && (
                  <div className="border-t border-[#ECE5D9] pt-1.5">
                    <p className="px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#7A746B]">
                      Filter by Dojo Branch
                    </p>
                    {searchResults.dojos.map((dojo) => (
                      <button
                        key={dojo.id}
                        type="button"
                        onClick={() => {
                          onSelectDojo(dojo.id);
                          setSearchQuery('');
                          setOpenMenu(null);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[#141312] hover:bg-[#F4EFE6] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{dojo.name}</p>
                          <p className="truncate text-[11.5px] text-[#7A746B]">
                            {dojo.code} · {dojo.cityArea}
                          </p>
                        </div>
                        {selectedDojoId === dojo.id && (
                          <Check className="h-4 w-4 shrink-0 text-[#B9211D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.modules.length === 0 &&
                  searchResults.dojos.length === 0 && (
                    <div className="px-4 py-6 text-center">
                      <p className="text-[13px] font-semibold text-[#141312]">
                        No direct match for &ldquo;{searchQuery}&rdquo;
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateModule('students');
                          setSearchQuery('');
                          setOpenMenu(null);
                        }}
                        className="mt-2 text-[12.5px] font-semibold text-[#B9211D] hover:underline cursor-pointer"
                      >
                        Search inside Students directory →
                      </button>
                    </div>
                  )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Zone: Branch Selector, Notification Bell, Help (?), Profile */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        {/* Compact Dojo Branch Filter Pill */}
        <div className="relative hidden md:block">
          <button
            type="button"
            onClick={() => toggleMenu('dojo')}
            aria-expanded={openMenu === 'dojo'}
            aria-haspopup="listbox"
            className="flex h-[40px] items-center gap-2 rounded-full border border-[#DFD8CB] bg-[#EFEAE0]/90 px-3.5 text-[12.5px] font-semibold text-[#2B2825] hover:border-[#C9C0B0] hover:bg-[#E8E2D6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Building2 className="h-3.5 w-3.5 shrink-0 text-[#7A746B]" />
            <span className="max-w-[140px] truncate">{dojoSelectorLabel}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[#7A746B] transition-transform ${
                openMenu === 'dojo' ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenu === 'dojo' && (
            <div
              role="listbox"
              aria-label="Select dojo scope"
              className="absolute right-0 mt-2 w-76 rounded-2xl border border-[#E6DFD2] bg-[#FCFBF9] py-1.5 shadow-[0_14px_36px_rgba(24,20,16,0.12)]"
            >
              <div className="border-b border-[#EDE7DB] px-4 py-2.5">
                <p className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#7A746B]">
                  Filter view by Dojo Branch
                </p>
              </div>
              <div className="max-h-[300px] overflow-y-auto py-1">
                <button
                  type="button"
                  role="option"
                  aria-selected={selectedDojoId === 'all'}
                  onClick={() => {
                    onSelectDojo('all');
                    setOpenMenu(null);
                  }}
                  className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-[13.5px] transition-colors cursor-pointer ${
                    selectedDojoId === 'all'
                      ? 'bg-[#FBF1EF] font-semibold text-[#9E1915]'
                      : 'text-[#141312] hover:bg-[#F5F0E8]'
                  }`}
                >
                  <div>
                    <p>All Dojos</p>
                    <p className="text-[11.5px] font-normal text-[#7A746B]">
                      {dojos.length} {dojos.length === 1 ? 'branch' : 'branches'}
                      {dataMode === 'demo' && (
                        <>
                          {' · '}
                          <span className="tabular-nums">
                            {formatIndianNumber(
                              dojos.reduce((s, d) => s + d.totalKaratekas, 0),
                            )}
                          </span>{' '}
                          students
                        </>
                      )}
                    </p>
                  </div>
                  {selectedDojoId === 'all' && (
                    <Check className="h-4 w-4 shrink-0 text-[#B9211D]" />
                  )}
                </button>

                {dojos.map((dojo) => {
                  const isSelected = selectedDojoId === dojo.id;
                  const archived = isDojoArchived(dojo);
                  return (
                    <button
                      key={dojo.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelectDojo(dojo.id);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-[13.5px] transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#FBF1EF] font-semibold text-[#9E1915]'
                          : 'text-[#141312] hover:bg-[#F5F0E8]'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate">
                          <span>{dojo.name}</span>
                          {archived && (
                            <span className="ml-1.5 text-[11.5px] font-medium text-[#7A746B]">
                              (Archived)
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[11.5px] font-normal text-[#7A746B]">
                          {dojo.code} ·{' '}
                          {dataMode === 'demo' ? (
                            <>
                              <span className="tabular-nums">
                                {formatIndianNumber(dojo.totalKaratekas)}
                              </span>{' '}
                              students
                            </>
                          ) : (
                            dojo.cityArea
                          )}
                        </p>
                      </div>
                      {isSelected && (
                        <Check className="h-4 w-4 shrink-0 text-[#B9211D]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Circular Notification Bell Icon Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('notifications')}
            aria-expanded={openMenu === 'notifications'}
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            className="relative flex h-[40px] w-[40px] items-center justify-center rounded-full bg-[#ECE6DB] text-[#141312] hover:bg-[#E2DBCE] transition-colors cursor-pointer"
          >
            <Bell className="h-[19px] w-[19px]" strokeWidth={2} />
            {unreadCount > 0 && (
              <span
                className="absolute right-[7px] top-[7px] h-[9px] w-[9px] rounded-full bg-[#C4221C] ring-2 ring-[#ECE6DB]"
                aria-hidden="true"
              />
            )}
          </button>

          {openMenu === 'notifications' && (
            <div className="absolute right-0 mt-2 w-[356px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E6DFD2] bg-[#FCFBF9] shadow-[0_14px_36px_rgba(24,20,16,0.12)]">
              <div className="flex items-center justify-between rounded-t-2xl border-b border-[#EDE7DB] bg-[#F5F0E8] px-4 py-3.5">
                <div>
                  <p className="text-[14.5px] font-bold text-[#141312]">
                    Notifications
                  </p>
                  <p className="text-[12px] text-[#7A746B] tabular-nums">
                    {unreadCount} unread updates
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-[12.5px] font-semibold text-[#B9211D] hover:text-[#9E1915] cursor-pointer whitespace-nowrap"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <div className="px-5 py-9 text-center">
                  <p className="text-[14.5px] font-bold text-[#141312]">
                    No notifications
                  </p>
                  <p className="mt-1 text-[12.5px] text-[#7A746B]">
                    Updates will appear here when available.
                  </p>
                </div>
              ) : (
                <ul className="max-h-[340px] divide-y divide-[#EDE7DB] overflow-y-auto">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onMarkNotificationRead(item.id);
                          onNavigateModule(item.targetModule);
                          setOpenMenu(null);
                        }}
                        className={`block w-full px-4 py-3.5 text-left transition-colors hover:bg-[#F5F0E8]/70 cursor-pointer ${
                          !item.read ? 'bg-[#FBF1EF]/55' : ''
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p
                            className={`text-[13.5px] ${
                              !item.read
                                ? 'font-bold text-[#141312]'
                                : 'font-medium text-[#534F49]'
                            }`}
                          >
                            {item.title}
                          </p>
                          <span className="shrink-0 font-mono-tabular text-[11px] text-[#7A746B]">
                            {item.timeAgo}
                          </span>
                        </div>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[#534F49]">
                          {item.message}
                        </p>
                        <p className="mt-1.5 text-[11.5px] text-[#7A746B]">
                          {item.dojoName}
                          {!item.read && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-semibold text-[#B9211D]">
                                Unread
                              </span>
                            </>
                          )}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Circular Help (?) Icon Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('help')}
            aria-expanded={openMenu === 'help'}
            aria-label="Portal guide and shortcuts"
            className="flex h-[40px] w-[40px] items-center justify-center rounded-full bg-[#ECE6DB] text-[#141312] hover:bg-[#E2DBCE] transition-colors cursor-pointer"
          >
            <HelpCircle className="h-[19px] w-[19px]" strokeWidth={2} />
          </button>

          {openMenu === 'help' && (
            <div className="absolute right-0 mt-2 w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E6DFD2] bg-[#FCFBF9] p-4 shadow-[0_14px_36px_rgba(24,20,16,0.12)]">
              <p className="text-[14px] font-bold text-[#141312]">
                {organisation.name}
              </p>
              <p className="mt-1 text-[12px] text-[#6A645B]">
                {dataMode === 'api'
                  ? 'Connected to live DojoFLOW Management API.'
                  : 'Viewing isolated Demo Preview dataset.'}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-[#534F49]">
                Web administration is scoped for Founder and Top Sensei roles.
                Use the branch selector to filter metrics across dojos.
              </p>
              <div className="mt-3 flex flex-col gap-1.5 border-t border-[#EDE7DB] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateModule('announcements');
                    setOpenMenu(null);
                  }}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-[#141312] hover:bg-[#F5F0E8] cursor-pointer"
                >
                  <Megaphone className="h-4 w-4 text-[#B9211D]" />
                  <span>Open Dojo Announcements</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateModule('settings');
                    setOpenMenu(null);
                  }}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-[#141312] hover:bg-[#F5F0E8] cursor-pointer"
                >
                  <Building2 className="h-4 w-4 text-[#B9211D]" />
                  <span>Organisation Profile &amp; Settings</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Administrator Profile Area */}
        <div className="relative pl-1">
          <button
            type="button"
            onClick={() => toggleMenu('profile')}
            aria-expanded={openMenu === 'profile'}
            className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 text-left hover:bg-[#EAE3D7]/75 transition-colors cursor-pointer"
          >
            <div
              className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2F2D2A] to-[#171614] text-[13px] font-bold tracking-[0.03em] text-[#FAF8F4] ring-2 ring-[#DFD8CB]"
              aria-hidden="true"
            >
              {currentAdmin.initials}
            </div>
            <div className="hidden leading-tight sm:block">
              <p className="text-[13.5px] font-bold text-[#141312] whitespace-nowrap">
                {currentAdmin.name}
              </p>
              <p className="text-[11.5px] font-medium text-[#5A554E] whitespace-nowrap">
                {roleSubtitle}
              </p>
            </div>
            <ChevronDown
              className={`hidden h-4 w-4 text-[#45413C] transition-transform sm:block ${
                openMenu === 'profile' ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenu === 'profile' && (
            <div className="absolute right-0 mt-2 w-76 rounded-2xl border border-[#E6DFD2] bg-[#FCFBF9] shadow-[0_14px_36px_rgba(24,20,16,0.12)]">
              <div className="rounded-t-2xl border-b border-[#EDE7DB] bg-[#F5F0E8] px-4 py-3.5">
                <p className="text-[14.5px] font-bold text-[#141312]">
                  {currentAdmin.name}
                </p>
                <p className="mt-0.5 text-[12.5px] font-medium text-[#534F49]">
                  {currentAdmin.role}
                  {currentAdmin.rank && currentAdmin.rank !== currentAdmin.role
                    ? ` · ${currentAdmin.rank}`
                    : ''}
                </p>
                {currentAdmin.email && (
                  <p className="mt-0.5 truncate text-[12px] text-[#7A746B]">
                    {currentAdmin.email}
                  </p>
                )}
                <p className="mt-1 text-[11.5px] text-[#7A746B]">
                  {currentAdmin.assignedScope}
                </p>
              </div>

              {/* Mobile branch selector inside profile menu */}
              <div className="border-b border-[#EDE7DB] px-4 py-3 md:hidden">
                <p className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#7A746B]">
                  Active Dojo Scope
                </p>
                <select
                  value={selectedDojoId}
                  onChange={(e) => {
                    onSelectDojo(e.target.value);
                    setOpenMenu(null);
                  }}
                  className="mt-1.5 w-full rounded-xl border border-[#DFD8CB] bg-[#FCFBF9] px-3 py-2 text-[13px] font-semibold text-[#141312]"
                >
                  <option value="all">All Dojos ({dojos.length})</option>
                  {dojos.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {dataMode === 'api' &&
                organisations.length > 1 &&
                onSelectOrganisation && (
                  <div className="border-b border-[#EDE7DB] px-4 py-3">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#7A746B]">
                      Authorised Organisations
                    </p>
                    <div className="mt-2 space-y-1">
                      {organisations.map((org) => {
                        const isCurrentOrg = org.id === activeOrgId;
                        return (
                          <button
                            key={org.id}
                            type="button"
                            onClick={() => {
                              onSelectOrganisation(org.id);
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                              isCurrentOrg
                                ? 'bg-[#FBF1EF] font-semibold text-[#9E1915]'
                                : 'text-[#141312] hover:bg-[#F5F0E8]'
                            }`}
                          >
                            <span className="truncate">{org.name}</span>
                            {isCurrentOrg && (
                              <Check className="h-4 w-4 shrink-0 text-[#B9211D]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {dataMode === 'demo' && adminProfiles.length > 1 && (
                <div className="px-4 py-3.5">
                  <p className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#7A746B]">
                    Demo Administrator Role
                  </p>
                  <div className="mt-2 space-y-1">
                    {adminProfiles.map((profile) => {
                      const isCurrent = profile.id === currentAdmin.id;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          onClick={() => {
                            onSwitchAdminProfile(profile.id);
                            setOpenMenu(null);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#FBF1EF] font-semibold text-[#9E1915]'
                              : 'text-[#141312] hover:bg-[#F5F0E8]'
                          }`}
                        >
                          <div>
                            <p>{profile.name}</p>
                            <p className="text-[11.5px] font-normal text-[#7A746B]">
                              {profile.role}
                            </p>
                          </div>
                          {isCurrent && (
                            <Check className="h-4 w-4 shrink-0 text-[#B9211D]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2 border-t border-[#EDE7DB] px-4 py-3">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateModule('settings');
                    setOpenMenu(null);
                  }}
                  className="text-left text-[13px] font-semibold text-[#141312] hover:text-[#B9211D] transition-colors cursor-pointer"
                >
                  Open Organisation Settings
                </button>

                {dataMode === 'api' && onSignOut && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onSignOut();
                    }}
                    className="inline-flex items-center gap-1.5 pt-1 text-left text-[13px] font-semibold text-[#B9211D] hover:text-[#9E1915] transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                )}

                {dataMode === 'demo' && onOpenLiveSignIn && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenLiveSignIn();
                    }}
                    className="pt-1 text-left text-[13px] font-semibold text-[#9E1915] hover:text-[#B9211D] transition-colors cursor-pointer"
                  >
                    Live Admin Sign-In
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
