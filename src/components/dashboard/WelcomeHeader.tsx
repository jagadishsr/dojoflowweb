import React from 'react';
import { ArrowRight, Building2 } from 'lucide-react';
import { DojoFlowDataMode } from '../../config/env';
import {
  AdminProfile,
  Dojo,
  NavigationModuleId,
  Organisation,
} from '../../types/domain';
import {
  formatAdminRoleHeading,
  formatWeekdayDDMMMYYYY,
} from '../../utils/formatters';
import { EnsoMark } from '../ui/EnsoMark';

interface WelcomeHeaderProps {
  admin: AdminProfile;
  organisation: Organisation;
  dojos: Dojo[];
  selectedDojoId: string;
  selectedDojoName: string;
  dataMode?: DojoFlowDataMode;
  onSelectDojo: (dojoId: string) => void;
  onNavigateModule: (moduleId: NavigationModuleId) => void;
}

/**
 * Japanese Zen Premium visual hero anchoring the Dashboard.
 * Combines deep sumi charcoal craftsmanship, subtle ensō brushwork, prominent
 * dojo/organisation identity, personalised executive greeting, and an inline
 * multi-branch selector whenever multiple dojo branches exist.
 */
export const WelcomeHeader: React.FC<WelcomeHeaderProps> = ({
  admin,
  organisation,
  dojos,
  selectedDojoId,
  selectedDojoName,
  dataMode = 'demo',
  onSelectDojo,
  onNavigateModule,
}) => {
  const todayLabel = formatWeekdayDDMMMYYYY(new Date());
  const activeBranch = dojos.find((d) => d.id === selectedDojoId);
  const operatingDojos = dojos.filter(
    (d) => d.apiStatus !== 'inactive' && d.status !== 'Inactive',
  );

  return (
    <section className="relative overflow-hidden rounded-lg border border-[#2A2621] bg-[#171614] text-[#FAF8F4]">
      {/* Restrained Japanese Ensō Brushstroke Art */}
      <div
        className="pointer-events-none absolute -right-10 -top-12 hidden opacity-[0.14] md:block"
        aria-hidden="true"
      >
        <EnsoMark
          className="h-64 w-64"
          strokeColor="#C8B598"
          accentColor="#B92922"
          showAccentDot
        />
      </div>

      {/* Subtle Vermilion Horizon Accent Hairline */}
      <div
        className="h-[3px] w-full bg-gradient-to-r from-[#B92922] via-[#911E19] to-transparent"
        aria-hidden="true"
      />

      <div className="relative z-10 px-6 py-7 sm:px-9 sm:py-9">
        <div className="flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="min-w-0 max-w-3xl">
            {/* Prominent Dojo & Organisation Identity Line */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] tracking-[0.01em] text-[#C8B598]">
              <span className="font-semibold text-[#FAF8F4]">
                {organisation.name}
              </span>
              {organisation.style && (
                <>
                  <span aria-hidden="true" className="text-[#C8B598]/45">
                    ·
                  </span>
                  <span>{organisation.style}</span>
                </>
              )}
              <span aria-hidden="true" className="text-[#C8B598]/45">
                ·
              </span>
              <span className="font-mono-tabular text-[12px] text-[#C8B598]/85">
                {todayLabel}
              </span>
              {dataMode === 'demo' && (
                <>
                  <span aria-hidden="true" className="text-[#C8B598]/45">
                    ·
                  </span>
                  <span className="font-semibold text-[#F28C85]">
                    Demo Preview
                  </span>
                </>
              )}
            </div>

            <h1 className="mt-3 font-display text-[30px] font-bold leading-[1.16] tracking-[-0.02em] text-[#FAF8F4] sm:text-[38px]">
              Welcome back, {formatAdminRoleHeading(admin)}
            </h1>

            <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-[#D6D0C5]">
              {activeBranch ? (
                <>
                  Viewing{' '}
                  <span className="font-semibold text-[#FAF8F4]">
                    {activeBranch.name}
                  </span>
                  {activeBranch.cityArea ? ` (${activeBranch.cityArea})` : ''} —
                  student enrollment, instructor assignments, attendance,
                  grading boards, and fee collection.
                </>
              ) : (
                <>
                  Command overview across{' '}
                  <span className="font-semibold text-[#FAF8F4]">
                    {selectedDojoName}
                  </span>{' '}
                  ({operatingDojos.length}{' '}
                  {operatingDojos.length === 1
                    ? 'operating dojo'
                    : 'operating dojos'}
                  ) — enrollment growth, daily attendance, grading progression,
                  and monthly tuition.
                </>
              )}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateModule('students')}
              className="inline-flex h-11 items-center gap-2 rounded-md bg-[#B92922] px-5 text-[13.5px] font-semibold text-white hover:bg-[#911E19] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Student Roster</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('schedules')}
              className="inline-flex h-11 items-center gap-2 rounded-md border border-[#C8B598]/30 bg-[#23211E] px-4.5 text-[13.5px] font-semibold text-[#FAF8F4] hover:border-[#C8B598]/70 hover:bg-[#2E2B27] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Class Schedules</span>
            </button>
          </div>
        </div>

        {/* Inline Multi-Branch Scope Switcher (rendered cleanly when multiple dojos exist) */}
        {dojos.length > 1 && (
          <div className="mt-7 border-t border-[#C8B598]/18 pt-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#C8B598]/85 whitespace-nowrap">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Branch scope</span>
              </span>

              <button
                type="button"
                onClick={() => onSelectDojo('all')}
                aria-pressed={selectedDojoId === 'all'}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedDojoId === 'all'
                    ? 'bg-[#FAF8F4] text-[#171614]'
                    : 'border border-[#C8B598]/22 bg-[#23211E]/70 text-[#D6D0C5] hover:border-[#C8B598]/55 hover:text-[#FAF8F4]'
                }`}
              >
                All Dojos ({dojos.length})
              </button>

              {dojos.slice(0, 6).map((dojo) => {
                const isSelected = selectedDojoId === dojo.id;
                return (
                  <button
                    key={dojo.id}
                    type="button"
                    onClick={() => onSelectDojo(dojo.id)}
                    aria-pressed={isSelected}
                    className={`max-w-[190px] truncate rounded-md px-3 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#B92922] text-white'
                        : 'border border-[#C8B598]/22 bg-[#23211E]/70 text-[#D6D0C5] hover:border-[#C8B598]/55 hover:text-[#FAF8F4]'
                    }`}
                  >
                    {dojo.shortName || dojo.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
