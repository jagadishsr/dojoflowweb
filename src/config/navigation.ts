import { NavigationItem } from '../types/viewModels';

/**
 * DojoFLOW Web — Static Navigation Registry
 * Separated from temporary demo data so UI shell navigation remains independent
 * of data source mode (demo vs. live HTTPS Management API).
 */
export const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    section: 'core',
    description:
      'Executive overview across dojos, attendance, schedules, grading, and fee collection.',
  },
  {
    id: 'dojos',
    label: 'Dojos',
    section: 'core',
    description:
      'Branch directory, training floor capacities, lead instructors, and operating status.',
  },
  {
    id: 'students',
    label: 'Students',
    section: 'core',
    description:
      'Karateka registry, Kyu and Dan progression records, attendance standing, and tuition status.',
  },
  {
    id: 'instructors',
    label: 'Instructors',
    section: 'core',
    description:
      'Sensei roster, Dan credentials, teaching allocations, and dojo assignments.',
  },
  {
    id: 'schedules',
    label: 'Schedules',
    section: 'operations',
    description:
      'Weekly dojo class timetables, mat allocations, and curriculum levels.',
  },
  {
    id: 'attendance',
    label: 'Attendance',
    section: 'operations',
    description:
      'Daily roll-call logs, session participation ratios, and longitudinal attendance trends.',
  },
  {
    id: 'fees',
    label: 'Fees & Payments',
    section: 'operations',
    description:
      'Monthly tuition cycles, settled receipts, pending balances, and dojo collection ratios.',
  },
  {
    id: 'grading',
    label: 'Grading',
    section: 'progression',
    description:
      'Kyu and Dan examination panels, eligible karateka rosters, and promotion records.',
  },
  {
    id: 'events',
    label: 'Events & Tournaments',
    section: 'progression',
    description:
      'Federation championships, Gasshuku seminars, inter-dojo meets, and athlete entries.',
  },
  {
    id: 'announcements',
    label: 'Announcements',
    section: 'progression',
    description:
      'Organisation-wide notices and branch updates published to the DojoFLOW mobile network.',
  },
  {
    id: 'reports',
    label: 'Reports',
    section: 'administration',
    description:
      'Structured federation performance summaries across retention, attendance, and revenue.',
  },
  {
    id: 'settings',
    label: 'Organisation Settings',
    section: 'administration',
    description:
      'Federation profile, billing parameters, belt curriculum standards, and role permissions.',
  },
];
