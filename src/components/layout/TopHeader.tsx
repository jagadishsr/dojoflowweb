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
  const [openMenu, setOpenMenu] = useState<'dojo' | 'notifications' | 'profile' | null>(null);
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
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E7E5E0] bg-[#FFFFFF] px-4 sm:px-6 lg:px-8">
      {/* Left Zone: Mobile trigger + Organisation Name / Context Breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E7E5E0] text-[#20232B] hover:bg-[#F7F6F3] lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex min-w-0 items-center gap-2.5">
          <span className="truncate text-[14.5px] font-bold tracking-[-0.015em] text-[#20232B]">
            {organisation.name}
          </span>
          <span
            className="hidden text-[#D6D3CC] sm:inline"
            aria-hidden="true"
          >
            /
          </span>
          <span className="hidden truncate text-[13.5px] font-medium text-[#7B8190] sm:inline">
            {activeModuleLabel}
          </span>
          <span
            className="hidden text-[#D6D3CC] xl:inline"
            aria-hidden="true"
          >
            ·
          </span>
          <span
            className={`hidden shrink-0 text-[11.5px] font-semibold tracking-[0.04em] xl:inline ${
              dataMode === 'api' ? 'text-[#1F7A4D]' : 'text-[#971923]'
            }`}
          >
            {dataMode === 'api' ? 'LIVE API' : 'DEMO DATA'}
          </span>
        </div>
      </div>

      {/* Right Zone: Dojo Selector, Notifications, Administrator Profile */}
      <div ref={headerControlsRef} className="flex shrink-0 items-center gap-2 sm:gap-3">
        {/* Dojo Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('dojo')}
            aria-expanded={openMenu === 'dojo'}
            aria-haspopup="listbox"
            className="flex h-10 items-center gap-2 rounded-lg border border-[#E7E5E0] bg-[#FBFBF9] px-3 text-[13px] font-semibold text-[#20232B] hover:border-[#CFCBC2] hover:bg-[#FFFFFF] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Building2 className="h-4 w-4 shrink-0 text-[#7B8190]" />
            <span className="max-w-[110px] truncate sm:max-w-[180px]">
              {dojoSelectorLabel}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#7B8190] transition-transform ${
                openMenu === 'dojo' ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenu === 'dojo' && (
            <div
              role="listbox"
              aria-label="Select dojo scope"
              className="absolute right-0 mt-2 w-72 rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] py-1.5 shadow-[0_12px_32px_rgba(32,35,43,0.09)]"
            >
              <div className="border-b border-[#EFECE6] px-3.5 py-2">
                <p className="text-[11.5px] font-semibold text-[#7B8190]">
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
                  className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-[13px] transition-colors cursor-pointer ${
                    selectedDojoId === 'all'
                      ? 'bg-[#FDF3F3] font-semibold text-[#971923]'
                      : 'text-[#20232B] hover:bg-[#F7F6F3]'
                  }`}
                >
                  <div>
                    <p>All Dojos</p>
                    <p className="text-[11.5px] font-normal text-[#7B8190]">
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
                    <Check className="h-4 w-4 shrink-0 text-[#C9212B]" />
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
                      className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#FDF3F3] font-semibold text-[#971923]'
                          : 'text-[#20232B] hover:bg-[#F7F6F3]'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate">
                          <span>{dojo.name}</span>
                          {archived && (
                            <span className="ml-1.5 text-[11.5px] font-medium text-[#7B8190]">
                              (Archived)
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[11.5px] font-normal text-[#7B8190]">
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
                        <Check className="h-4 w-4 shrink-0 text-[#C9212B]" />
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
            className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] text-[#20232B] hover:border-[#CFCBC2] hover:bg-[#FBFBF9] transition-colors cursor-pointer"
          >
            <Bell className="h-[18px] w-[18px] text-[#4E5463]" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#C9212B] px-1 text-[10.5px] font-bold text-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {openMenu === 'notifications' && (
            <div className="absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] shadow-[0_12px_32px_rgba(32,35,43,0.09)]">
              <div className="flex items-center justify-between border-b border-[#EFECE6] px-4 py-3">
                <div>
                  <p className="text-[13.5px] font-bold text-[#20232B]">Notifications</p>
                  <p className="text-[11.5px] text-[#7B8190] tabular-nums">
                    {unreadCount} unread updates
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-[12px] font-semibold text-[#C9212B] hover:text-[#971923] cursor-pointer whitespace-nowrap"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-[13px] font-semibold text-[#20232B]">
                    No notifications
                  </p>
                  <p className="mt-1 text-[12px] text-[#7B8190]">
                    Updates will appear here when available.
                  </p>
                </div>
              ) : (
                <ul className="max-h-[320px] divide-y divide-[#EFECE6] overflow-y-auto">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onMarkNotificationRead(item.id);
                          onNavigateModule(item.targetModule);
                          setOpenMenu(null);
                        }}
                        className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[#FBFBF9] cursor-pointer ${
                          !item.read ? 'bg-[#FDF3F3]/40' : ''
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p
                            className={`text-[13px] ${
                              !item.read
                                ? 'font-semibold text-[#20232B]'
                                : 'font-medium text-[#555B6A]'
                            }`}
                          >
                            {item.title}
                          </p>
                          <span className="shrink-0 text-[11px] text-[#7B8190] tabular-nums">
                            {item.timeAgo}
                          </span>
                        </div>
                        <p className="mt-1 text-[12px] leading-relaxed text-[#555B6A]">
                          {item.message}
                        </p>
                        <p className="mt-1.5 text-[11.5px] text-[#7B8190]">
                          {item.dojoName}
                          {!item.read && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-semibold text-[#C9212B]">Unread</span>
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
        <div className="hidden h-6 w-px bg-[#E7E5E0] sm:block" aria-hidden="true" />

        {/* Administrator Profile */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('profile')}
            aria-expanded={openMenu === 'profile'}
            className="flex h-10 items-center gap-2.5 rounded-lg px-1.5 pr-2 text-left hover:bg-[#F7F6F3] transition-colors cursor-pointer"
          >
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#20232B] text-[12px] font-bold tracking-[0.02em] text-white"
              aria-hidden="true"
            >
              {currentAdmin.initials}
            </div>
            <div className="hidden leading-tight md:block">
              <p className="text-[13px] font-semibold text-[#20232B] whitespace-nowrap">
                {currentAdmin.name}
              </p>
              <p className="text-[11.5px] font-medium text-[#7B8190] whitespace-nowrap">
                {currentAdmin.role}
              </p>
            </div>
            <ChevronDown
              className={`hidden h-4 w-4 text-[#7B8190] transition-transform md:block ${
                openMenu === 'profile' ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenu === 'profile' && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] shadow-[0_12px_32px_rgba(32,35,43,0.09)]">
              <div className="border-b border-[#EFECE6] px-4 py-3.5">
                <p className="text-[13.5px] font-bold text-[#20232B]">
                  {currentAdmin.name}
                </p>
                <p className="mt-0.5 text-[12px] font-medium text-[#555B6A]">
                  {currentAdmin.role}
                  {currentAdmin.rank && currentAdmin.rank !== currentAdmin.role
                    ? ` · ${currentAdmin.rank}`
                    : ''}
                </p>
                {currentAdmin.email && (
                  <p className="mt-0.5 truncate text-[11.5px] text-[#7B8190]">
                    {currentAdmin.email}
                  </p>
                )}
                <p className="mt-1 text-[11.5px] text-[#7B8190]">
                  {currentAdmin.assignedScope}
                </p>
              </div>

              {dataMode === 'api' &&
                organisations.length > 1 &&
                onSelectOrganisation && (
                  <div className="border-b border-[#EFECE6] px-4 py-3">
                    <p className="text-[11.5px] font-semibold text-[#7B8190]">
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
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors cursor-pointer ${
                              isCurrentOrg
                                ? 'bg-[#FDF3F3] font-semibold text-[#971923]'
                                : 'text-[#20232B] hover:bg-[#F7F6F3]'
                            }`}
                          >
                            <span className="truncate">{org.name}</span>
                            {isCurrentOrg && (
                              <Check className="h-4 w-4 shrink-0 text-[#C9212B]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {dataMode === 'demo' && adminProfiles.length > 1 && (
                <div className="px-4 py-3">
                  <p className="text-[11.5px] font-semibold text-[#7B8190]">
                    Demo administrator perspective
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#7B8190]">
                    Web administration is restricted to Founder and Top Sensei roles.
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
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#FDF3F3] font-semibold text-[#971923]'
                              : 'text-[#20232B] hover:bg-[#F7F6F3]'
                          }`}
                        >
                          <div>
                            <p>{profile.name}</p>
                            <p className="text-[11.5px] font-normal text-[#7B8190]">
                              {profile.role}
                            </p>
                          </div>
                          {isCurrent && (
                            <Check className="h-4 w-4 shrink-0 text-[#C9212B]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5 border-t border-[#EFECE6] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateModule('settings');
                    setOpenMenu(null);
                  }}
                  className="text-left text-[12.5px] font-semibold text-[#20232B] hover:text-[#C9212B] transition-colors cursor-pointer"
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
                    className="inline-flex items-center gap-1.5 pt-1 text-left text-[12.5px] font-semibold text-[#C9212B] hover:text-[#971923] transition-colors cursor-pointer"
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
                    className="pt-1 text-left text-[12.5px] font-semibold text-[#971923] hover:text-[#C9212B] transition-colors cursor-pointer"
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
