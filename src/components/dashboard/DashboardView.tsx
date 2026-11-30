import React from 'react';
import { DojoFlowDataMode } from '../../config/env';
import {
  AdminProfile,
  DashboardSnapshot,
  Dojo,
  NavigationModuleId,
  Organisation,
} from '../../types/domain';
import { AttendanceOverview } from './AttendanceOverview';
import { DashboardQuickActions } from './DashboardQuickActions';
import { FeeCollectionOverview } from './FeeCollectionOverview';
import { RecentActivities } from './RecentActivities';
import { StudentGrowthAnalytics } from './StudentGrowthAnalytics';
import { SummaryMetrics } from './SummaryMetrics';
import { UpcomingClasses } from './UpcomingClasses';
import { UpcomingGradingAndTournaments } from './UpcomingGradingAndTournaments';
import { WelcomeHeader } from './WelcomeHeader';

interface DashboardViewProps {
  admin: AdminProfile;
  organisation: Organisation;
  dojos: Dojo[];
  snapshot: DashboardSnapshot;
  selectedDojoId: string;
  dataMode?: DojoFlowDataMode;
  onSelectDojo: (dojoId: string) => void;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  admin,
  organisation,
  dojos,
  snapshot,
  selectedDojoId,
  dataMode = 'demo',
  onSelectDojo,
  onNavigateModule,
}) => {
  const isLiveApi = Boolean(snapshot.metrics.apiCounts);

  return (
    <div className="space-y-9">
      {/* 1. Japanese Zen Hero Header, Dojo Identity & Multi-Branch Scope */}
      <WelcomeHeader
        admin={admin}
        organisation={organisation}
        dojos={dojos}
        selectedDojoId={selectedDojoId}
        selectedDojoName={snapshot.selectedDojoName}
        dataMode={dataMode}
        onSelectDojo={onSelectDojo}
        onNavigateModule={onNavigateModule}
      />

      {/* 2. Large Core Academy Statistics (Students, Instructors, Active Classes, Grading) */}
      <SummaryMetrics
        metrics={snapshot.metrics}
        organisation={organisation}
        onNavigateModule={onNavigateModule}
      />

      {/* 3. Useful Operational Quick Actions */}
      <DashboardQuickActions
        dataMode={dataMode}
        onNavigateModule={onNavigateModule}
      />

      {/* 4. Student Growth Analytics & Fee Collection Overview */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <StudentGrowthAnalytics
            growthSeries={snapshot.studentGrowthSeries ?? []}
            beltDistribution={snapshot.beltDistribution ?? []}
            totalStudents={snapshot.metrics.totalKaratekas}
            isLiveApi={isLiveApi}
            onNavigateModule={onNavigateModule}
          />
        </div>
        <div className="xl:col-span-5">
          <FeeCollectionOverview
            feeSummary={snapshot.feeSummary}
            organisation={organisation}
            selectedDojoId={selectedDojoId}
            onSelectDojo={onSelectDojo}
            onNavigateModule={onNavigateModule}
          />
        </div>
      </div>

      {/* 5. Attendance Overview & Upcoming Grading / Tournaments */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <AttendanceOverview
            series={snapshot.attendanceSeries}
            dojos={dojos}
            selectedDojoId={selectedDojoId}
            onSelectDojo={onSelectDojo}
          />
        </div>
        <div className="xl:col-span-5">
          <UpcomingGradingAndTournaments
            events={snapshot.upcomingEvents}
            onNavigateModule={onNavigateModule}
          />
        </div>
      </div>

      {/* 6. Upcoming Classes & Recent Operational Activities */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <UpcomingClasses
            classes={snapshot.upcomingClasses}
            onNavigateModule={onNavigateModule}
          />
        </div>
        <div className="xl:col-span-5">
          <RecentActivities activities={snapshot.recentActivities} />
        </div>
      </div>
    </div>
  );
};
