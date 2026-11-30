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
import { KaratePromoCard } from './KaratePromoCard';
import { StudentGrowthAnalytics } from './StudentGrowthAnalytics';
import { SummaryMetrics } from './SummaryMetrics';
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
    <div className="space-y-4">
      {/* 1. Mount Fuji, Vermilion Sun & Cherry Blossom Hero Header */}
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

      {/* 2. Four Equal-Width KPI Cards */}
      <SummaryMetrics
        metrics={snapshot.metrics}
        organisation={organisation}
        growthSeries={snapshot.studentGrowthSeries ?? []}
        upcomingClassesCount={snapshot.upcomingClasses.length}
        isLiveApi={isLiveApi}
        onNavigateModule={onNavigateModule}
      />

      {/* 3. Middle Row: Student Growth (5) · Attendance (4) · Karate Promo Card (3) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <StudentGrowthAnalytics
            growthSeries={snapshot.studentGrowthSeries ?? []}
            beltDistribution={snapshot.beltDistribution ?? []}
            totalStudents={snapshot.metrics.totalKaratekas}
            isLiveApi={isLiveApi}
            onNavigateModule={onNavigateModule}
          />
        </div>
        <div className="xl:col-span-4">
          <AttendanceOverview
            series={snapshot.attendanceSeries}
            attendanceSummary={snapshot.attendanceSummary}
            dojos={dojos}
            selectedDojoId={selectedDojoId}
            onSelectDojo={onSelectDojo}
          />
        </div>
        <div className="xl:col-span-3">
          <KaratePromoCard />
        </div>
      </div>

      {/* 4. Lower Row: Fees Collection (5) · Upcoming Events (7) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <FeeCollectionOverview
            feeSummary={snapshot.feeSummary}
            organisation={organisation}
            selectedDojoId={selectedDojoId}
            onSelectDojo={onSelectDojo}
            onNavigateModule={onNavigateModule}
          />
        </div>
        <div className="xl:col-span-7">
          <UpcomingGradingAndTournaments
            events={snapshot.upcomingEvents}
            onNavigateModule={onNavigateModule}
          />
        </div>
      </div>

      {/* 5. Bottom Full-Width Quick Actions Bar */}
      <DashboardQuickActions
        dataMode={dataMode}
        onNavigateModule={onNavigateModule}
      />
    </div>
  );
};
