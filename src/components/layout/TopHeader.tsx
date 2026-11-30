import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  LogOut,
  Menu,
} from 'lucide-react';
import { DojoFlowDataMode } from '../../config/env';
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
  activeModuleLabel,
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
    'dojo' | 'notifications' | 'profile' | null
  >(null);
  const headerControlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        headerControlsRef.current &&
        !headerControlsRef.current.contains(event.target as Node)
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
      ? `${selectedDojo.name} (Archived)`
      : selectedDojo.name
    : `All Dojos (${dojos.length})`;

  const toggleMenu = (target: 'dojo' | 'notifications' | 'profile') => {
    setOpenMenu((prev) => (prev === target ? null : target));
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E6E0D5] bg-[#FAF8F4]/95 px-4 backdrop-blur-sm sm:px-7 lg:px-10">
      {/* Left Zone: Mobile trigger + Semantic Contextual Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#E6E0D5] bg-[#FFFFFF] text-[#171614] hover:border-[#171614] lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-2 text-[13.5px]"
        >
          <ol className="flex min-w-0 items-center gap-2">
            <li className="min-w-0">
              <button
                type="button"
                onClick={() => onNavigateModule('dashboard')}
                className="font-display block max-w-[180px] truncate text-[16px] font-bold tracking-[-0.015em] text-[#171614] hover:text-[#B92922] transition-colors cursor-pointer sm:max-w-[260px]"
              >
                {organisation.name}
              </button>
            </li>
            {selectedDojo && (
              <>
                <li
                  className="hidden text-[#C8B598] md:inline"
                  aria-hidden="true"
                >
                  /
                </li>
                <li className="hidden min-w-0 md:inline">
                  <button
                    type="button"
                    onClick={() => toggleMenu('dojo')}
                    className="max-w-[150px] truncate font-medium text-[#534F49] hover:text-[#171614] transition-colors cursor-pointer"
                  >
                    {selectedDojo.shortName || selectedDojo.name}
                  </button>
                </li>
              </>
            )}
            <li
              className="hidden text-[#C8B598] sm:inline"
              aria-hidden="true"
            >
              /
            </li>
            <li className="hidden min-w-0 sm:inline">
              <span
                aria-current="page"
                className="truncate font-semibold text-[#171614]"
              >
                {activeModuleLabel}
              </span>
            </li>
          </ol>
          <span
            className="hidden text-[#C8B598] xl:inline"
            aria-hidden="true"
          >
            ·
          </span>
          <span
            className={`hidden shrink-0 text-[12px] font-semibold tracking-[0.03em] xl:inline ${
              dataMode === 'api' ? 'text-[#1F6B48]' : 'text-[#911E19]'
            }`}
          >
            {dataMode === 'api' ? 'Live API' : 'Demo Preview'}
          </span>
        </nav>
      </div>

      {/* Right Zone: Dojo Selector, Notifications, Administrator Profile */}
      <div
        ref={headerControlsRef}
        className="flex shrink-0 items-center gap-2.5 sm:gap-3"
      >
        {/* Dojo Scope Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('dojo')}
            aria-expanded={openMenu === 'dojo'}
            aria-haspopup="listbox"
            className="flex h-10 items-center gap-2 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#171614] hover:border-[#171614] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Building2 className="h-4 w-4 shrink-0 text-[#787268]" />
            <span className="max-w-[110px] truncate sm:max-w-[180px]">
              {dojoSelectorLabel}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#787268] transition-transform ${
                openMenu === 'dojo' ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenu === 'dojo' && (
            <div
              role="listbox"
              aria-label="Select dojo scope"
              className="absolute right-0 mt-2 w-76 rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] py-1.5 shadow-[0_14px_36px_rgba(23,22,20,0.12)]"
            >
              <div className="border-b border-[#EDE8DE] px-4 py-2.5">
                <p className="text-[12px] font-semibold text-[#787268]">
                  Filter administration view by dojo
                </p>
              </div>
              <div className="py-1">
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
                      ? 'bg-[#FBF1EF] font-semibold text-[#911E19]'
                      : 'text-[#171614] hover:bg-[#FAF8F4]'
                  }`}
                >
                  <div>
                    <p>All Dojos</p>
                    <p className="text-[12px] font-normal text-[#787268]">
                      {dojos.length} {dojos.length === 1 ? 'branch' : 'branches'}
                      {dataMode === 'demo' && (
                        <>
                          {' · '}
                          <span className="tabular-nums">
                            {formatIndianNumber(
                              dojos.reduce((s, d) => s + d.totalKaratekas, 0),
                            )}
                          </span>{' '}
                          karatekas
                        </>
                      )}
                    </p>
                  </div>
                  {selectedDojoId === 'all' && (
                    <Check className="h-4 w-4 shrink-0 text-[#B92922]" />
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
                          ? 'bg-[#FBF1EF] font-semibold text-[#911E19]'
                          : 'text-[#171614] hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate">
                          <span>{dojo.name}</span>
                          {archived && (
                            <span className="ml-1.5 text-[12px] font-medium text-[#787268]">
                              (Archived)
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[12px] font-normal text-[#787268]">
                          {dojo.code} ·{' '}
                          {dataMode === 'demo' ? (
                            <>
                              <span className="tabular-nums">
                                {formatIndianNumber(dojo.totalKaratekas)}
                              </span>{' '}
                              karatekas
                            </>
                          ) : (
                            dojo.cityArea
                          )}
                        </p>
                      </div>
                      {isSelected && (
                        <Check className="h-4 w-4 shrink-0 text-[#B92922]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('notifications')}
            aria-expanded={openMenu === 'notifications'}
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            className="relative flex h-10 w-10 items-center justify-center rounded-md border border-[#CFC7B8] bg-[#FFFFFF] text-[#171614] hover:border-[#171614] transition-colors cursor-pointer"
          >
            <Bell className="h-[18px] w-[18px] text-[#534F49]" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#B92922] px-1 text-[10.5px] font-bold text-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {openMenu === 'notifications' && (
            <div className="absolute right-0 mt-2 w-[356px] max-w-[calc(100vw-2rem)] rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] shadow-[0_14px_36px_rgba(23,22,20,0.12)]">
              <div className="flex items-center justify-between border-b border-[#EDE8DE] bg-[#FAF8F4] px-4 py-3.5 rounded-t-lg">
                <div>
                  <p className="font-display text-[15px] font-bold text-[#171614]">
                    Notifications
                  </p>
                  <p className="text-[12px] text-[#787268] tabular-nums">
                    {unreadCount} unread updates
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-[12.5px] font-semibold text-[#B92922] hover:text-[#911E19] cursor-pointer whitespace-nowrap"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <div className="px-5 py-9 text-center">
                  <p className="font-display text-[15px] font-bold text-[#171614]">
                    No notifications
                  </p>
                  <p className="mt-1 text-[12.5px] text-[#787268]">
                    Updates will appear here when available.
                  </p>
                </div>
              ) : (
                <ul className="max-h-[340px] divide-y divide-[#EDE8DE] overflow-y-auto">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onMarkNotificationRead(item.id);
                          onNavigateModule(item.targetModule);
                          setOpenMenu(null);
                        }}
                        className={`block w-full px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F4] cursor-pointer ${
                          !item.read ? 'bg-[#FBF1EF]/45' : ''
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p
                            className={`text-[13.5px] ${
                              !item.read
                                ? 'font-semibold text-[#171614]'
                                : 'font-medium text-[#534F49]'
                            }`}
                          >
                            {item.title}
                          </p>
                          <span className="shrink-0 font-mono-tabular text-[11px] text-[#787268]">
                            {item.timeAgo}
                          </span>
                        </div>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[#534F49]">
                          {item.message}
                        </p>
                        <p className="mt-1.5 text-[11.5px] text-[#787268]">
                          {item.dojoName}
                          {!item.read && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-semibold text-[#B92922]">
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

        {/* Hairline Divider */}
        <div
          className="hidden h-6 w-px bg-[#E6E0D5] sm:block"
          aria-hidden="true"
        />

        {/* Administrator Profile */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('profile')}
            aria-expanded={openMenu === 'profile'}
            className="flex h-10 items-center gap-2.5 rounded-md px-1.5 pr-2 text-left hover:bg-[#EDE8DE]/60 transition-colors cursor-pointer"
          >
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[#171614] font-display text-[12.5px] font-bold tracking-[0.02em] text-[#FAF8F4]"
              aria-hidden="true"
            >
              {currentAdmin.initials}
            </div>
            <div className="hidden leading-tight md:block">
              <p className="text-[13.5px] font-semibold text-[#171614] whitespace-nowrap">
                {currentAdmin.name}
              </p>
              <p className="text-[11.5px] font-medium text-[#787268] whitespace-nowrap">
                {currentAdmin.role}
              </p>
            </div>
            <ChevronDown
              className={`hidden h-4 w-4 text-[#787268] transition-transform md:block ${
                openMenu === 'profile' ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenu === 'profile' && (
            <div className="absolute right-0 mt-2 w-76 rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] shadow-[0_14px_36px_rgba(23,22,20,0.12)]">
              <div className="border-b border-[#EDE8DE] bg-[#FAF8F4] px-4 py-3.5 rounded-t-lg">
                <p className="font-display text-[15px] font-bold text-[#171614]">
                  {currentAdmin.name}
                </p>
                <p className="mt-0.5 text-[12.5px] font-medium text-[#534F49]">
                  {currentAdmin.role}
                  {currentAdmin.rank && currentAdmin.rank !== currentAdmin.role
                    ? ` · ${currentAdmin.rank}`
                    : ''}
                </p>
                {currentAdmin.email && (
                  <p className="mt-0.5 truncate text-[12px] text-[#787268]">
                    {currentAdmin.email}
                  </p>
                )}
                <p className="mt-1 text-[12px] text-[#787268]">
                  {currentAdmin.assignedScope}
                </p>
              </div>

              {dataMode === 'api' &&
                organisations.length > 1 &&
                onSelectOrganisation && (
                  <div className="border-b border-[#EDE8DE] px-4 py-3">
                    <p className="text-[12px] font-semibold text-[#787268]">
                      Authorised organisations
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
                            className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                              isCurrentOrg
                                ? 'bg-[#FBF1EF] font-semibold text-[#911E19]'
                                : 'text-[#171614] hover:bg-[#FAF8F4]'
                            }`}
                          >
                            <span className="truncate">{org.name}</span>
                            {isCurrentOrg && (
                              <Check className="h-4 w-4 shrink-0 text-[#B92922]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {dataMode === 'demo' && adminProfiles.length > 1 && (
                <div className="px-4 py-3.5">
                  <p className="text-[12px] font-semibold text-[#787268]">
                    Demo administrator perspective
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#787268]">
                    Web administration is restricted to Founder and Top Sensei
                    roles.
                  </p>
                  <div className="mt-2.5 space-y-1">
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
                          className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#FBF1EF] font-semibold text-[#911E19]'
                              : 'text-[#171614] hover:bg-[#FAF8F4]'
                          }`}
                        >
                          <div>
                            <p>{profile.name}</p>
                            <p className="text-[11.5px] font-normal text-[#787268]">
                              {profile.role}
                            </p>
                          </div>
                          {isCurrent && (
                            <Check className="h-4 w-4 shrink-0 text-[#B92922]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2 border-t border-[#EDE8DE] px-4 py-3">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateModule('settings');
                    setOpenMenu(null);
                  }}
                  className="text-left text-[13px] font-semibold text-[#171614] hover:text-[#B92922] transition-colors cursor-pointer"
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
                    className="inline-flex items-center gap-1.5 pt-1 text-left text-[13px] font-semibold text-[#B92922] hover:text-[#911E19] transition-colors cursor-pointer"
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
                    className="pt-1 text-left text-[13px] font-semibold text-[#911E19] hover:text-[#B92922] transition-colors cursor-pointer"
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
