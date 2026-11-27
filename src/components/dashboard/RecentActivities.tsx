import React, { useMemo, useState } from 'react';
import { ActivityItem } from '../../types/domain';
import { EmptyState } from '../ui/EmptyState';
import { SectionCard } from '../ui/SectionCard';

interface RecentActivitiesProps {
  activities: ActivityItem[];
}

type ActivityFilter = 'All' | ActivityItem['category'];

const CATEGORY_FILTERS: ActivityFilter[] = [
  'All',
  'Grading',
  'Fees',
  'Attendance',
];

export const RecentActivities: React.FC<RecentActivitiesProps> = ({
  activities,
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<ActivityFilter>('All');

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
                className={`rounded-[4px] px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#171614] text-[#FAF8F4]'
                    : 'text-[#534F49] hover:bg-[#F4F1EA] hover:text-[#171614]'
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
        <ul className="divide-y divide-[#EDE8DE]">
          {visibleActivities.map((item) => (
            <li key={item.id} className="px-6 py-4.5 sm:px-7">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[14px] font-semibold text-[#171614]">
                  {item.summary}
                </p>
                <span className="shrink-0 font-mono-tabular text-[11.5px] text-[#787268]">
                  {item.timestampLabel}
                </span>
              </div>

              <p className="mt-1 text-[13px] leading-relaxed text-[#534F49]">
                {item.detail}
              </p>

              <p className="mt-2 text-[12px] text-[#787268]">
                <span
                  className={
                    item.category === 'Grading'
                      ? 'font-semibold text-[#911E19]'
                      : item.category === 'Fees'
                        ? 'font-semibold text-[#1F6B48]'
                        : 'font-semibold text-[#1E3251]'
                  }
                >
                  {item.category}
                </span>
                <span className="mx-1.5 text-[#C8B598]" aria-hidden="true">
                  ·
                </span>
                <span>{item.dojoName}</span>
                <span className="mx-1.5 text-[#C8B598]" aria-hidden="true">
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
