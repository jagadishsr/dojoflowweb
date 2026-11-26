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
import { RecentActivities } from './RecentActivities';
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
  return (
    <div className="space-y-6">
      <WelcomeHeader
        admin={admin}
        selectedDojoId={selectedDojoId}
        selectedDojoName={snapshot.selectedDojoName}
        dataMode={dataMode}
        onResetDojoScope={() => onSelectDojo('all')}
        onNavigateModule={onNavigateModule}
      />

      <SummaryMetrics
        metrics={snapshot.metrics}
        organisation={organisation}
        onNavigateModule={onNavigateModule}
      />

      {/* Primary Analytical & Progression Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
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

      {/* Operations & Activity Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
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
