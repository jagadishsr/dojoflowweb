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
        <div className="divide-y divide-[#EFECE6]">
          {filteredEvents.map((event) => {
            const isGrading = event.kind === 'Grading';
            return (
              <button
                key={event.id}
                type="button"
                onClick={() =>
                  onNavigateModule(isGrading ? 'grading' : 'events')
                }
                className="group flex w-full items-start gap-4 px-6 py-4 text-left transition-colors hover:bg-[#FBFBF9] cursor-pointer"
              >
                {/* Crisp Architectural Calendar Block */}
                <div className="flex w-[50px] shrink-0 flex-col items-center justify-center rounded-lg border border-[#E7E5E0] bg-[#F7F6F3] py-2 text-center tabular-nums">
                  <span
                    className={`text-[10px] font-bold tracking-[0.06em] ${
                      isGrading ? 'text-[#C9212B]' : 'text-[#555B6A]'
                    }`}
                  >
                    {event.monthShort}
                  </span>
                  <span className="mt-0.5 text-[18px] font-bold leading-none text-[#20232B]">
                    {event.dayNumber}
                  </span>
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[14px] font-semibold text-[#20232B] group-hover:text-[#971923] transition-colors">
                      {event.title}
                    </p>
                    <span
                      className={`text-[11.5px] font-semibold whitespace-nowrap ${
                        isGrading ? 'text-[#971923]' : 'text-[#20232B]'
                      }`}
                    >
                      {event.kind}
                    </span>
                  </div>

                  <p className="mt-1 text-[12.5px] text-[#555B6A]">
                    <span>{event.venue}</span>
                    <span className="mx-1.5 text-[#CFCBC2]" aria-hidden="true">
                      ·
                    </span>
                    <span className="tabular-nums font-medium text-[#20232B]">
                      {event.participantsLabel}
                    </span>
                  </p>

                  <p className="mt-1 text-[12px] text-[#7B8190]">
                    <span>{event.highlightNote}</span>
                    <span className="mx-1.5 text-[#CFCBC2]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-medium text-[#555B6A]">
                      {event.statusLabel}
                    </span>
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[#EFECE6] px-6 py-3">
        <button
          type="button"
          onClick={() => onNavigateModule('grading')}
          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#20232B] hover:text-[#C9212B] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Grading panels</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onNavigateModule('events')}
          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#20232B] hover:text-[#C9212B] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>All tournaments</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </SectionCard>
  );
};
