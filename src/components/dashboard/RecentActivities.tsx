import React, { useMemo, useState } from 'react';
import { ActivityItem } from '../../types/domain';
import { EmptyState } from '../ui/EmptyState';
import { SectionCard } from '../ui/SectionCard';

interface RecentActivitiesProps {
  activities: ActivityItem[];
}

type ActivityFilter = 'All' | ActivityItem['category'];

const CATEGORY_FILTERS: ActivityFilter[] = ['All', 'Grading', 'Fees', 'Attendance'];

export const RecentActivities: React.FC<RecentActivitiesProps> = ({
  activities,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<ActivityFilter>('All');

  const visibleActivities = useMemo(() => {
    if (selectedCategory === 'All') return activities;
    return activities.filter((item) => item.category === selectedCategory);
  }, [activities, selectedCategory]);

  return (
    <SectionCard
      title="Recent Activities"
      subtitle="Latest operational updates recorded across the federation"
      noPadding
      action={
        <div
          role="tablist"
          aria-label="Filter recent activities"
          className="flex items-center gap-1"
        >
          {CATEGORY_FILTERS.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#20232B] text-white'
                    : 'text-[#555B6A] hover:bg-[#F7F6F3] hover:text-[#20232B]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      }
    >
      {visibleActivities.length === 0 ? (
        <EmptyState
          title="No matching recent activity"
          description="No recent updates were recorded under this category for the current dojo filter."
          actionLabel="Show all activity"
          onAction={() => setSelectedCategory('All')}
        />
      ) : (
        <ul className="divide-y divide-[#EFECE6]">
          {visibleActivities.map((item) => (
            <li key={item.id} className="px-6 py-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[13.5px] font-semibold text-[#20232B]">
                  {item.summary}
                </p>
                <span className="shrink-0 text-[11.5px] font-medium text-[#7B8190] tabular-nums">
                  {item.timestampLabel}
                </span>
              </div>

              <p className="mt-1 text-[12.5px] leading-relaxed text-[#555B6A]">
                {item.detail}
              </p>

              <p className="mt-1.5 text-[11.5px] text-[#7B8190]">
                <span
                  className={
                    item.category === 'Grading'
                      ? 'font-semibold text-[#971923]'
                      : 'font-semibold text-[#20232B]'
                  }
                >
                  {item.category}
                </span>
                <span className="mx-1.5 text-[#CFCBC2]" aria-hidden="true">
                  ·
                </span>
                <span>{item.dojoName}</span>
                <span className="mx-1.5 text-[#CFCBC2]" aria-hidden="true">
                  ·
                </span>
                <span>{item.actor}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
};
