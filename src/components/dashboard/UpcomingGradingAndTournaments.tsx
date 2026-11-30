import React from 'react';
import { CalendarDays, Plus, Trophy, Users } from 'lucide-react';
import {
  GradingOrTournamentEvent,
  NavigationModuleId,
} from '../../types/domain';
import { BeltMiniIcon } from '../ui/MartialArtsIcons';

interface UpcomingGradingAndTournamentsProps {
  events: GradingOrTournamentEvent[];
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

function computeCountdownLabel(event: GradingOrTournamentEvent): string {
  const rawIso = event.rawTournament?.startDate;
  const candidateDate =
    typeof rawIso === 'string' && rawIso.trim().length > 0
      ? new Date(rawIso)
      : event.dateLabel
        ? new Date(event.dateLabel)
        : null;

  if (candidateDate && !Number.isNaN(candidateDate.getTime())) {
    const today = new Date();
    const startOfToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    ).getTime();
    const startOfEvent = new Date(
      candidateDate.getFullYear(),
      candidateDate.getMonth(),
      candidateDate.getDate(),
    ).getTime();
    const diffDays = Math.round((startOfEvent - startOfToday) / 86_400_000);
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1 Day';
    if (diffDays > 1 && diffDays <= 365) return `${diffDays} Days`;
  }

  return event.statusLabel || 'Scheduled';
}

function getEventBadgeStyle(event: GradingOrTournamentEvent) {
  const lowerTitle = event.title.toLowerCase();
  if (
    lowerTitle.includes('workshop') ||
    lowerTitle.includes('seminar') ||
    lowerTitle.includes('clinic')
  ) {
    return {
      container:
        'bg-gradient-to-br from-[#5A5956] via-[#41403E] to-[#2C2B29] text-white',
      icon: Users,
    };
  }
  if (event.kind === 'Grading') {
    return {
      container:
        'bg-gradient-to-br from-[#343230] via-[#21201E] to-[#131211] text-white',
      icon: BeltMiniIcon,
    };
  }
  return {
    container:
      'bg-gradient-to-br from-[#C4241E] via-[#A91B16] to-[#83120E] text-white',
    icon: Trophy,
  };
}

export const UpcomingGradingAndTournaments: React.FC<
  UpcomingGradingAndTournamentsProps
> = ({ events, onNavigateModule }) => {
  const visibleEvents = events.slice(0, 3);

  return (
    <section
      aria-label="Upcoming Events"
      className="dashboard-card flex h-full flex-col justify-between rounded-2xl p-5"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CalendarDays
            className="h-[20px] w-[20px] shrink-0 text-[#B9211D]"
            strokeWidth={2.4}
          />
          <h2 className="text-[17px] font-extrabold tracking-[-0.015em] text-[#141312]">
            Upcoming Events
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onNavigateModule('events')}
          className="inline-flex items-center gap-1 rounded-full border border-[#DFD8CB] bg-[#FCFBF9] px-3.5 py-1.5 text-[12.5px] font-bold text-[#141312] shadow-[0_2px_6px_rgba(24,20,16,0.04)] hover:border-[#B9211D] hover:text-[#B9211D] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
          <span>Add Event</span>
        </button>
      </div>

      {/* Events List */}
      {visibleEvents.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <p className="text-[14px] font-bold text-[#141312]">
            No upcoming events scheduled
          </p>
          <p className="mt-1 max-w-xs text-[12.5px] text-[#7A746B]">
            Tournaments, belt grading exams, and dojo seminars will appear here
            once scheduled.
          </p>
        </div>
      ) : (
        <div className="mt-3 flex-1 divide-y divide-[#ECE5D9]">
          {visibleEvents.map((event) => {
            const badge = getEventBadgeStyle(event);
            const BadgeIcon = badge.icon;
            const countdownLabel = computeCountdownLabel(event);
            const targetModule: NavigationModuleId =
              event.kind === 'Grading' ? 'grading' : 'events';

            return (
              <button
                key={event.id}
                type="button"
                onClick={() => onNavigateModule(targetModule)}
                className="group flex w-full items-center justify-between gap-3.5 py-3 text-left transition-colors hover:bg-[#F5F0E8]/55 rounded-xl px-2 -mx-2 cursor-pointer"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <div
                    className={`flex h-[40px] w-[54px] shrink-0 items-center justify-center rounded-xl shadow-[0_3px_10px_rgba(20,18,16,0.14)] ${badge.container}`}
                    aria-hidden="true"
                  >
                    <BadgeIcon className="h-[20px] w-[20px]" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-extrabold tracking-[-0.01em] text-[#141312] group-hover:text-[#B9211D] transition-colors">
                      {event.title}
                    </p>
                    <p className="mt-0.5 truncate text-[12.5px] font-medium text-[#5A554E]">
                      {event.dateLabel}
                      {event.venue ? ` · ${event.venue}` : ''}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 rounded-full border border-[#F5D6D1] bg-[#FCECE9] px-3.5 py-1 text-[12px] font-bold text-[#B9211D] whitespace-nowrap tabular-nums">
                  {countdownLabel}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
