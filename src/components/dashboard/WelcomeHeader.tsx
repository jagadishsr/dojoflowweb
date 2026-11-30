import React from 'react';
import { DojoFlowDataMode } from '../../config/env';
import {
  AdminProfile,
  Dojo,
  NavigationModuleId,
  Organisation,
} from '../../types/domain';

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

export const WelcomeHeader: React.FC<WelcomeHeaderProps> = ({
  admin,
  selectedDojoId,
  selectedDojoName,
  onSelectDojo,
}) => {
  const honorificGreeting = (
    admin.honorificTitle?.trim() ||
    (admin.role === 'Founder' ? 'SHIHAN' : admin.role.toUpperCase())
  ).toUpperCase();

  return (
    <section
      aria-label="Dojo overview banner"
      className="relative -mx-4 -mb-3 min-h-[172px] overflow-hidden px-5 pt-6 pb-8 sm:-mx-6 sm:min-h-[186px] sm:px-7 lg:-mx-7 lg:min-h-[198px] lg:px-8 lg:pt-7 lg:pb-10"
    >
      {/* Full Mount Fuji, Vermilion Sun & Cherry Blossom ink-wash artwork with seamless alpha mask */}
      <div
        className="hero-fuji-mask pointer-events-none absolute -top-3 -bottom-2 right-0 w-[86%] select-none overflow-hidden sm:w-[74%] lg:w-[64%] xl:w-[60%]"
        aria-hidden="true"
      >
        <img
          src="/src/assets/images/dojoflow_hero_fuji_1796017544842.jpg"
          alt=""
          className="h-full w-full object-cover object-[76%_56%] mix-blend-multiply opacity-95"
        />
        {/* Soft bottom mist dissolve behind the top edge of the KPI row */}
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#F5F0E8] via-[#F5F0E8]/65 to-transparent" />
      </div>

      {/* Left Foreground Typography */}
      <div className="relative z-10 max-w-xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[#282623]">
          WELCOME, {honorificGreeting}
        </p>

        <h1 className="mt-1.5 text-[36px] font-extrabold leading-[1.06] tracking-[-0.028em] text-[#0E0D0C] sm:text-[42px] lg:text-[46px]">
          Dojo Overview
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] font-medium text-[#3B3833] sm:text-[14.5px]">
          <span>Students</span>
          <span className="text-[#8E877D]" aria-hidden="true">
            ·
          </span>
          <span>Instructors</span>
          <span className="text-[#8E877D]" aria-hidden="true">
            ·
          </span>
          <span>Training</span>
          <span className="text-[#8E877D]" aria-hidden="true">
            ·
          </span>
          <span>Grading</span>
          <span className="text-[#8E877D]" aria-hidden="true">
            ·
          </span>
          <span>Events</span>

          {selectedDojoId !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectDojo('all')}
              className="ml-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#DFD6C7] bg-[#FCFBF9]/90 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#9E1915] hover:border-[#B9211D] cursor-pointer"
              title="Reset branch filter to All Dojos"
            >
              <span>{selectedDojoName}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
