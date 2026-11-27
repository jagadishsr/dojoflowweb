import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  GradingOrTournamentEvent,
  NavigationModuleId,
} from '../../types/domain';
import { EmptyState } from '../ui/EmptyState';
import { SectionCard } from '../ui/SectionCard';
import { SegmentedControl } from '../ui/SegmentedControl';

interface UpcomingGradingAndTournamentsProps {
  events: GradingOrTournamentEvent[];
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

type EventKindFilter = 'All' | 'Grading' | 'Tournament';

export const UpcomingGradingAndTournaments: React.FC<
  UpcomingGradingAndTournamentsProps
> = ({ events, onNavigateModule }) => {
  const [filter, setFilter] = useState<EventKindFilter>('All');

  const filteredEvents = useMemo(() => {
    if (filter === 'All') return events;
    return events.filter((e) => e.kind === filter);
  }, [events, filter]);

  return (
    <SectionCard
      title="Upcoming Grading & Tournaments"
      subtitle="Scheduled Kyu/Dan assessments and federation competitions"
      noPadding
      action={
        <SegmentedControl
          ariaLabel="Filter grading and tournaments"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'All', label: 'All' },
            { value: 'Grading', label: 'Grading' },
            { value: 'Tournament', label: 'Tournaments' },
          ]}
        />
      }
    >
      {filteredEvents.length === 0 ? (
        <EmptyState
          title="No upcoming grading or tournament events"
          description="Events scheduled for the selected dojo will appear here."
          actionLabel="Open Events & Tournaments"
          onAction={() => onNavigateModule('events')}
        />
      ) : (
        <div className="divide-y divide-[#EDE8DE]">
          {filteredEvents.map((event) => {
            const isGrading = event.kind === 'Grading';
            return (
              <button
                key={event.id}
                type="button"
                onClick={() =>
                  onNavigateModule(isGrading ? 'grading' : 'events')
                }
                className="group flex w-full items-start gap-4 px-6 py-4.5 text-left transition-colors hover:bg-[#FAF8F4] cursor-pointer sm:px-7"
              >
                {/* Hinoki-tinted Architectural Calendar Plaque */}
                <div className="flex w-[54px] shrink-0 flex-col items-center justify-center rounded-md border border-[#E6E0D5] bg-[#F4F1EA] py-2 text-center tabular-nums">
                  <span
                    className={`text-[10.5px] font-bold tracking-[0.06em] ${
                      isGrading ? 'text-[#B92922]' : 'text-[#1E3251]'
                    }`}
                  >
                    {event.monthShort}
                  </span>
                  <span className="mt-0.5 font-display text-[20px] font-bold leading-none text-[#171614]">
                    {event.dayNumber}
                  </span>
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[14.5px] font-semibold text-[#171614] group-hover:text-[#911E19] transition-colors">
                      {event.title}
                    </p>
                    <span
                      className={`text-[12px] font-semibold whitespace-nowrap ${
                        isGrading ? 'text-[#911E19]' : 'text-[#1E3251]'
                      }`}
                    >
                      {event.kind}
                    </span>
                  </div>

                  <p className="mt-1 text-[13px] text-[#534F49]">
                    <span>{event.venue}</span>
                    <span className="mx-1.5 text-[#C8B598]" aria-hidden="true">
                      ·
                    </span>
                    <span className="tabular-nums font-medium text-[#171614]">
                      {event.participantsLabel}
                    </span>
                  </p>

                  <p className="mt-1 text-[12px] text-[#787268]">
                    <span>{event.highlightNote}</span>
                    <span className="mx-1.5 text-[#C8B598]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-medium text-[#534F49]">
                      {event.statusLabel}
                    </span>
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[#EDE8DE] bg-[#FAF8F4]/70 px-6 py-3.5 sm:px-7">
        <button
          type="button"
          onClick={() => onNavigateModule('grading')}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#171614] hover:text-[#B92922] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Grading panels</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onNavigateModule('events')}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#171614] hover:text-[#B92922] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>All tournaments</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </SectionCard>
  );
};
