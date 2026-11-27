import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { ClassSession, NavigationModuleId } from '../../types/domain';
import { EmptyState } from '../ui/EmptyState';
import { SectionCard } from '../ui/SectionCard';
import { SegmentedControl } from '../ui/SegmentedControl';

interface UpcomingClassesProps {
  classes: ClassSession[];
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

export const UpcomingClasses: React.FC<UpcomingClassesProps> = ({
  classes,
  onNavigateModule,
}) => {
  const hasRecurringScheduled = useMemo(
    () => classes.some((c) => c.dayBucket === 'Scheduled'),
    [classes],
  );
  const [dayFilter, setDayFilter] = useState<'Today' | 'Tomorrow' | 'All'>(
    'Today',
  );

  const filteredClasses = useMemo(() => {
    if (dayFilter === 'All') return classes;
    const direct = classes.filter((c) => c.dayBucket === dayFilter);
    if (direct.length > 0 || !hasRecurringScheduled) return direct;
    return dayFilter === 'Today'
      ? classes.filter((c) => c.dayBucket === 'Scheduled')
      : [];
  }, [classes, dayFilter, hasRecurringScheduled]);

  return (
    <SectionCard
      title="Upcoming Classes"
      subtitle={`${filteredClasses.length} ${
        filteredClasses.length === 1 ? 'session' : 'sessions'
      } scheduled for ${dayFilter.toLowerCase()}`}
      noPadding
      action={
        <SegmentedControl
          ariaLabel="Filter upcoming classes by day"
          value={dayFilter}
          onChange={setDayFilter}
          options={
            hasRecurringScheduled
              ? [
                  { value: 'Today', label: 'Today' },
                  { value: 'Tomorrow', label: 'Tomorrow' },
                  { value: 'All', label: 'All' },
                ]
              : [
                  { value: 'Today', label: 'Today' },
                  { value: 'Tomorrow', label: 'Tomorrow' },
                ]
          }
        />
      }
    >
      {filteredClasses.length === 0 ? (
        <EmptyState
          title={`No classes scheduled for ${dayFilter.toLowerCase()}`}
          description="Try switching days or expanding the dojo selector to view sessions across all branches."
          actionLabel="View full schedules"
          onAction={() => onNavigateModule('schedules')}
        />
      ) : (
        <div className="divide-y divide-[#EDE8DE]">
          {filteredClasses.map((session) => {
            const fillRatio =
              session.capacity > 0
                ? Math.min(
                    100,
                    Math.round((session.enrolled / session.capacity) * 100),
                  )
                : 0;
            const isCheckinOpen = session.status === 'Check-in Open';

            return (
              <div
                key={session.id}
                className="flex flex-col gap-3 px-6 py-4.5 transition-colors hover:bg-[#FAF8F4] sm:flex-row sm:items-center sm:justify-between sm:px-7"
              >
                {/* Time + Session Details */}
                <div className="flex min-w-0 items-start gap-5">
                  <div className="w-[88px] shrink-0 pt-0.5 font-mono-tabular">
                    <p className="text-[13.5px] font-semibold text-[#171614]">
                      {session.startTime}
                    </p>
                    <p className="text-[11.5px] text-[#787268]">
                      to {session.endTime}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5">
                      <p className="truncate text-[14.5px] font-semibold text-[#171614]">
                        {session.title}
                      </p>
                      {isCheckinOpen && (
                        <span className="text-[12px] font-semibold text-[#B92922]">
                          Check-in open
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[13px] text-[#534F49]">
                      <span>{session.dojoName}</span>
                      <span className="mx-1.5 text-[#C8B598]" aria-hidden="true">
                        ·
                      </span>
                      <span>{session.instructorName}</span>
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#787268]">
                      <span>{session.discipline}</span>
                      <span className="mx-1.5 text-[#C8B598]" aria-hidden="true">
                        ·
                      </span>
                      <span>{session.beltRange}</span>
                    </p>
                  </div>
                </div>

                {/* Enrollment & Capacity */}
                {session.capacity > 0 && (
                  <div className="flex shrink-0 items-center justify-between gap-4 sm:w-[138px] sm:flex-col sm:items-end sm:gap-1.5">
                    <p className="font-mono-tabular text-[12.5px] font-semibold text-[#171614]">
                      {session.enrolled}
                      <span className="font-sans font-normal text-[#787268]">
                        {' '}
                        / {session.capacity} enrolled
                      </span>
                    </p>
                    <div className="h-[4px] w-24 overflow-hidden rounded-full bg-[#EDE8DE] sm:w-full">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${fillRatio}%`,
                          backgroundColor:
                            fillRatio >= 90 ? '#B92922' : '#1E3251',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[#EDE8DE] bg-[#FAF8F4]/70 px-6 py-3.5 sm:px-7">
        <span className="text-[12px] text-[#787268]">
          Synchronised with DojoFLOW Sensei roll-call rosters
        </span>
        <button
          type="button"
          onClick={() => onNavigateModule('schedules')}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#171614] hover:text-[#B92922] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Full schedule</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </SectionCard>
  );
};
