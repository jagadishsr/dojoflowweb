import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import {
  formatMutationError,
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  AttendanceSessionDto,
  CreateAttendanceRequest,
  UpdateAttendanceRequest,
} from '../../types/api';
import { ClassSession, StudentRecord } from '../../types/viewModels';
import {
  dateStringToInputIso,
  formatDateDDMMYYYY,
  inputIsoToAndroidDate,
  isFutureCalendarDate,
} from '../../utils/formatters';
import {
  fetchAllAttendanceSessions,
  findMatchingAttendanceSession,
} from '../../utils/attendanceLookup';
import { FORM_INPUT_CLASS, FORM_LABEL_CLASS } from '../../theme/tokens';
import { FormDrawer } from '../ui/FormDrawer';

/**
 * Mark Session Attendance — Exact Android Parity (Section 6.1).
 *
 * - Display-only header with schedule/class title & time (plus schedule selector ONLY when opened without a preselected schedule from the Attendance module).
 * - Visible `Session Date *` picker (DD-MM-YYYY, strictly rejects future dates).
 * - Active students in the schedule's Dojo shown with 3-state marks: Present / Absent / Unmarked.
 * - Bulk controls: `All Present`, `All Absent`, `Reset`.
 * - Summary displaying Present / Absent / Unmarked counts.
 * - Unmarked students trigger `Incomplete Attendance` confirmation (`Review Unmarked` / `Save Anyway`).
 * - Exhaustively paginates existing attendance sessions for the dojo before deciding POST vs PATCH,
 *   never falling back to duplicate POST creation if existing-session verification is incomplete.
 */

type MarkStatus = 'present' | 'absent' | 'unmarked';

interface SessionAttendanceDrawerProps {
  open: boolean;
  schedule: ClassSession | null;
  availableSchedules?: ClassSession[];
  schedulesIncomplete?: boolean;
  service: DojoFlowDataService;
  orgId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const INPUT_CLASS = FORM_INPUT_CLASS;
const LABEL_CLASS = FORM_LABEL_CLASS;

export const SessionAttendanceDrawer: React.FC<
  SessionAttendanceDrawerProps
> = ({
  open,
  schedule,
  availableSchedules = [],
  schedulesIncomplete = false,
  service,
  orgId,
  onClose,
  onSaved,
}) => {
  const wasOpenRef = useRef<boolean>(false);

  const [pickedScheduleId, setPickedScheduleId] = useState<string>('');
  const [attendanceDate, setAttendanceDate] = useState<string>(() =>
    formatDateDDMMYYYY(new Date()),
  );
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [existingSessions, setExistingSessions] = useState<
    AttendanceSessionDto[]
  >([]);
  const [sessionsLookupComplete, setSessionsLookupComplete] =
    useState<boolean>(false);
  const [marks, setMarks] = useState<Record<string, MarkStatus>>({});
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [loadError, setLoadError] = useState<MutationErrorState | null>(null);
  const [showIncompletePrompt, setShowIncompletePrompt] = useState(false);
  const [patchSubmitting, setPatchSubmitting] = useState(false);
  const [patchError, setPatchError] = useState<MutationErrorState | null>(null);

  const createSubmit = useIdempotentSubmit('attendance');

  const activeSchedule: ClassSession | null = useMemo(() => {
    if (schedule) return schedule;
    if (pickedScheduleId) {
      return availableSchedules.find((s) => s.id === pickedScheduleId) ?? null;
    }
    return availableSchedules[0] ?? null;
  }, [schedule, pickedScheduleId, availableSchedules]);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setPickedScheduleId(schedule?.id ?? availableSchedules[0]?.id ?? '');
      setAttendanceDate(formatDateDDMMYYYY(new Date()));
      setMarks({});
      setExistingSessions([]);
      setSessionsLookupComplete(false);
      setShowIncompletePrompt(false);
      setLoadError(null);
      setPatchError(null);
      setPatchSubmitting(false);
      createSubmit.reset();
    }
    wasOpenRef.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, schedule?.id]);

  // Fetch active roster and exhaustively paginate ALL existing attendance sessions for the dojo
  useEffect(() => {
    if (
      !open ||
      !activeSchedule ||
      service.mode !== 'api' ||
      !service.getAllStudentsInScope ||
      (!service.getAllAttendanceSessionsInScope &&
        !service.getAttendanceSessions)
    ) {
      return;
    }

    const controller = new AbortController();
    setLoadingRoster(true);
    setLoadError(null);
    setSessionsLookupComplete(false);

    const fetchAllSessions = service.getAllAttendanceSessionsInScope
      ? service.getAllAttendanceSessionsInScope(activeSchedule.dojoId, orgId, {
          signal: controller.signal,
        })
      : fetchAllAttendanceSessions(
          (cursor, limit) =>
            service.getAttendanceSessions!(activeSchedule.dojoId, orgId, {
              cursor,
              limit,
              signal: controller.signal,
            }),
          { pageSize: 100, signal: controller.signal },
        );

    Promise.all([
      service.getAllStudentsInScope(activeSchedule.dojoId, orgId, {
        status: 'active',
        signal: controller.signal,
      }),
      fetchAllSessions,
    ])
      .then(([roster, sessionsResult]) => {
        if (controller.signal.aborted) return;
        setStudents(roster);
        setExistingSessions(sessionsResult.items);
        setSessionsLookupComplete(sessionsResult.complete);
        if (!sessionsResult.complete) {
          setLoadError({
            code: 'ATTENDANCE_LOOKUP_INCOMPLETE',
            message:
              'Could not verify all existing attendance pages for this dojo. Saving is disabled to prevent creating duplicate attendance sessions.',
          });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setSessionsLookupComplete(false);
        setLoadError(formatMutationError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingRoster(false);
        }
      });

    return () => controller.abort();
  }, [open, activeSchedule?.id, activeSchedule?.dojoId, orgId, service]);

  // Find existing session matching (dojoId, classId, date) across all fetched pages
  const matchingSession = useMemo<AttendanceSessionDto | null>(() => {
    if (!activeSchedule || !attendanceDate.trim()) return null;
    return findMatchingAttendanceSession(
      existingSessions,
      activeSchedule.dojoId,
      activeSchedule.id,
      attendanceDate,
    );
  }, [existingSessions, activeSchedule, attendanceDate]);

  // Hydrate marks whenever matchingSession or students changes
  useEffect(() => {
    const nextMarks: Record<string, MarkStatus> = {};
    const presentSet = new Set(matchingSession?.presentStudentIds ?? []);
    const absentSet = new Set(matchingSession?.absentStudentIds ?? []);
    for (const student of students) {
      if (presentSet.has(student.id)) {
        nextMarks[student.id] = 'present';
      } else if (absentSet.has(student.id)) {
        nextMarks[student.id] = 'absent';
      } else {
        nextMarks[student.id] = 'unmarked';
      }
    }
    setMarks(nextMarks);
    setShowIncompletePrompt(false);
    createSubmit.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchingSession?.id, students, attendanceDate]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let unmarked = 0;
    for (const student of students) {
      const m = marks[student.id] ?? 'unmarked';
      if (m === 'present') present += 1;
      else if (m === 'absent') absent += 1;
      else unmarked += 1;
    }
    return { present, absent, unmarked };
  }, [students, marks]);

  const canWrite =
    service.mode === 'api' &&
    Boolean(service.createAttendance && service.updateAttendance);
  const submitting = patchSubmitting || createSubmit.submitting;
  const activeError = loadError ?? patchError ?? createSubmit.error;

  const setStudentMark = (studentId: string, status: 'present' | 'absent') => {
    setMarks((prev) => ({
      ...prev,
      [studentId]: prev[studentId] === status ? 'unmarked' : status,
    }));
    setShowIncompletePrompt(false);
    if (patchError) setPatchError(null);
    if (createSubmit.error) createSubmit.clearError();
  };

  const applyBulkMark = (status: MarkStatus) => {
    const next: Record<string, MarkStatus> = {};
    for (const student of students) {
      next[student.id] = status;
    }
    setMarks(next);
    setShowIncompletePrompt(false);
  };

  const executePersist = async () => {
    if (
      !canWrite ||
      !activeSchedule ||
      submitting ||
      loadingRoster ||
      !sessionsLookupComplete ||
      loadError
    ) {
      return;
    }

    if (!attendanceDate.trim()) {
      setPatchError({
        code: 'VALIDATION_ERROR',
        message: 'Session Date is required.',
      });
      return;
    }
    if (isFutureCalendarDate(attendanceDate)) {
      setPatchError({
        code: 'VALIDATION_ERROR',
        message: 'Attendance cannot be marked for a future date.',
      });
      return;
    }

    const presentStudentIds: string[] = [];
    const absentStudentIds: string[] = [];
    const unmarkedStudentIds: string[] = [];

    for (const student of students) {
      const status = marks[student.id] ?? 'unmarked';
      if (status === 'present') presentStudentIds.push(student.id);
      else if (status === 'absent') absentStudentIds.push(student.id);
      else unmarkedStudentIds.push(student.id);
    }

    const sessionTime = `${activeSchedule.startTime} - ${activeSchedule.endTime}`;

    if (matchingSession && service.updateAttendance) {
      setPatchSubmitting(true);
      setPatchError(null);
      try {
        const patch: UpdateAttendanceRequest = {
          dojoId: activeSchedule.dojoId,
          classId: activeSchedule.id,
          date: attendanceDate.trim(),
          sessionTime,
          title: activeSchedule.title,
          instructorName: activeSchedule.instructorName,
          presentStudentIds,
          absentStudentIds,
          unmarkedStudentIds,
          totalStudents: students.length,
        };
        await service.updateAttendance(orgId, matchingSession.id, patch);
        onSaved(
          `Attendance updated for ${activeSchedule.title} (${presentStudentIds.length}/${students.length} present).`,
        );
        onClose();
      } catch (err: unknown) {
        setPatchError(formatMutationError(err));
      } finally {
        setPatchSubmitting(false);
      }
      return;
    }

    if (!service.createAttendance) return;
    const createPayload: CreateAttendanceRequest = {
      dojoId: activeSchedule.dojoId,
      classId: activeSchedule.id,
      date: attendanceDate.trim(),
      sessionTime,
      title: activeSchedule.title,
      instructorName: activeSchedule.instructorName,
      presentStudentIds,
      absentStudentIds,
      unmarkedStudentIds,
      totalStudents: students.length,
    };

    const created = await createSubmit.execute((idempotencyKey) =>
      service.createAttendance!(orgId, createPayload, idempotencyKey),
    );
    if (created) {
      onSaved(
        created.replayed
          ? `Attendance already recorded for ${activeSchedule.title} (idempotent replay).`
          : `Attendance saved for ${activeSchedule.title} (${presentStudentIds.length}/${students.length} present).`,
      );
      onClose();
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (
      !canWrite ||
      !activeSchedule ||
      submitting ||
      loadingRoster ||
      !sessionsLookupComplete ||
      loadError
    ) {
      return;
    }

    if (!attendanceDate.trim()) {
      setPatchError({
        code: 'VALIDATION_ERROR',
        message: 'Session Date is required.',
      });
      return;
    }
    if (isFutureCalendarDate(attendanceDate)) {
      setPatchError({
        code: 'VALIDATION_ERROR',
        message: 'Attendance cannot be marked for a future date.',
      });
      return;
    }

    if (counts.unmarked > 0 && !showIncompletePrompt) {
      setShowIncompletePrompt(true);
      return;
    }

    void executePersist();
  };

  const todayIso = dateStringToInputIso(formatDateDDMMYYYY(new Date()));

  return (
    <FormDrawer
      open={open}
      title="Mark Session Attendance"
      subtitle={
        activeSchedule
          ? `${activeSchedule.title} · ${activeSchedule.startTime} – ${activeSchedule.endTime}`
          : 'Select a scheduled class session to mark attendance.'
      }
      submitting={submitting}
      error={activeError}
      submitLabel={matchingSession ? 'Update Attendance' : 'Save Attendance'}
      submitDisabled={
        !canWrite ||
        !activeSchedule ||
        loadingRoster ||
        !sessionsLookupComplete ||
        Boolean(loadError) ||
        students.length === 0
      }
      formId="session-attendance-form"
      onClose={onClose}
    >
      <form
        id="session-attendance-form"
        onSubmit={handleSubmit}
        className="space-y-5"
        noValidate
      >
        {/* Schedule picker only if opened from Attendance module without a preselected schedule */}
        {!schedule && availableSchedules.length > 0 && (
          <div>
            <label htmlFor="att-schedule" className={LABEL_CLASS}>
              Class Session ({availableSchedules.length} loaded)
            </label>
            <select
              id="att-schedule"
              value={activeSchedule?.id ?? ''}
              onChange={(e) => setPickedScheduleId(e.target.value)}
              className={INPUT_CLASS}
            >
              {availableSchedules.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.startTime}–{s.endTime}) · {s.dojoName}
                </option>
              ))}
            </select>
            {schedulesIncomplete && (
              <p className="mt-1.5 text-[12px] font-medium text-[#A55A10]">
                Some schedules could not be loaded. Narrow the top dojo scope
                selector if your target class session is not listed.
              </p>
            )}
          </div>
        )}

        {!activeSchedule ? (
          <div className="rounded-md border border-[#EDE8DE] bg-[#FAF8F4] p-4 text-[13.5px] text-[#534F49]">
            No class schedules found in the current scope. Create a class
            schedule first before marking session attendance.
          </div>
        ) : (
          <>
            {/* Display-only class banner */}
            <div className="rounded-md border border-[#EDE8DE] bg-[#FAF8F4] px-4 py-3 text-[13px]">
              <p className="font-display text-[15px] font-bold text-[#171614]">
                {activeSchedule.title}
              </p>
              <p className="mt-0.5 font-mono-tabular text-[12.5px] text-[#534F49]">
                {activeSchedule.startTime} – {activeSchedule.endTime} ·{' '}
                {activeSchedule.dojoName}
                {matchingSession ? ' · Existing session loaded' : ''}
              </p>
            </div>

            {/* Session Date * (no future dates) */}
            <div>
              <label htmlFor="att-date" className={LABEL_CLASS}>
                Session Date <span className="text-[#B92922]">*</span>
              </label>
              <input
                id="att-date"
                type="date"
                max={todayIso}
                required
                value={dateStringToInputIso(attendanceDate)}
                onChange={(e) => {
                  setAttendanceDate(
                    e.target.value ? inputIsoToAndroidDate(e.target.value) : '',
                  );
                  setPatchError(null);
                  setShowIncompletePrompt(false);
                }}
                className={`${INPUT_CLASS} font-mono-tabular`}
              />
            </div>

            {/* Summary counts + Bulk Controls */}
            <div className="space-y-3.5 border-t border-[#EDE8DE] pt-5">
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-md border border-[#C1DFCE] bg-[#EDF6F1] px-2.5 py-2.5">
                  <p className="text-[11.5px] font-semibold text-[#1F6B48]">
                    Present
                  </p>
                  <p className="font-display mt-0.5 text-[20px] font-bold text-[#1F6B48] tabular-nums">
                    {counts.present}
                  </p>
                </div>
                <div className="rounded-md border border-[#EBC4BF] bg-[#FBF1EF] px-2.5 py-2.5">
                  <p className="text-[11.5px] font-semibold text-[#B92922]">
                    Absent
                  </p>
                  <p className="font-display mt-0.5 text-[20px] font-bold text-[#B92922] tabular-nums">
                    {counts.absent}
                  </p>
                </div>
                <div className="rounded-md border border-[#EDE8DE] bg-[#FAF8F4] px-2.5 py-2.5">
                  <p className="text-[11.5px] font-semibold text-[#787268]">
                    Unmarked
                  </p>
                  <p className="font-display mt-0.5 text-[20px] font-bold text-[#534F49] tabular-nums">
                    {counts.unmarked}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={loadingRoster || submitting}
                  onClick={() => applyBulkMark('present')}
                  className="rounded-md border border-[#C1DFCE] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-semibold text-[#1F6B48] hover:bg-[#EDF6F1] transition-colors cursor-pointer"
                >
                  All Present
                </button>
                <button
                  type="button"
                  disabled={loadingRoster || submitting}
                  onClick={() => applyBulkMark('absent')}
                  className="rounded-md border border-[#EBC4BF] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-semibold text-[#B92922] hover:bg-[#FBF1EF] transition-colors cursor-pointer"
                >
                  All Absent
                </button>
                <button
                  type="button"
                  disabled={loadingRoster || submitting}
                  onClick={() => applyBulkMark('unmarked')}
                  className="rounded-md border border-[#E6E0D5] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-semibold text-[#534F49] hover:border-[#171614] hover:text-[#171614] transition-colors cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Incomplete Attendance Confirmation Banner (Android Section 6.1) */}
            {showIncompletePrompt && counts.unmarked > 0 && (
              <div
                role="alertdialog"
                aria-label="Incomplete Attendance"
                className="rounded-md border border-[#E8CFA4] bg-[#FDF6EB] p-4 space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A55A10]" />
                  <div>
                    <p className="text-[13.5px] font-bold text-[#7A4309]">
                      Incomplete Attendance
                    </p>
                    <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#7A4309]">
                      {counts.unmarked} active karateka
                      {counts.unmarked === 1 ? ' is' : 's are'} still unmarked.
                      Review unmarked students or save anyway?
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setShowIncompletePrompt(false)}
                    className="h-8.5 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3.5 text-[12.5px] font-semibold text-[#171614] hover:border-[#171614] transition-colors cursor-pointer"
                  >
                    Review Unmarked
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void executePersist()}
                    className="h-8.5 rounded-md bg-[#B92922] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#911E19] transition-colors cursor-pointer"
                  >
                    Save Anyway
                  </button>
                </div>
              </div>
            )}

            {/* Active Student Roll Call List */}
            {loadingRoster ? (
              <p className="py-6 text-center text-[13px] text-[#787268]">
                Loading active dojo roster and checking existing attendance
                records...
              </p>
            ) : students.length === 0 ? (
              <p className="rounded-md border border-[#EDE8DE] bg-[#FAF8F4] p-4 text-center text-[13px] text-[#787268]">
                No active karatekas found in {activeSchedule.dojoName}.
              </p>
            ) : (
              <div className="divide-y divide-[#EDE8DE] rounded-md border border-[#E6E0D5] bg-[#FFFFFF]">
                {students.map((student) => {
                  const status = marks[student.id] ?? 'unmarked';
                  return (
                    <div
                      key={student.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-[#171614]">
                          {student.name}
                        </p>
                        <p className="mt-0.5 font-mono-tabular text-[12px] text-[#787268]">
                          {student.rollNumber || student.memberId} ·{' '}
                          {student.rankLabel}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={submitting}
                          aria-pressed={status === 'present'}
                          onClick={() => setStudentMark(student.id, 'present')}
                          className={`inline-flex h-8.5 items-center gap-1 rounded-md border px-3 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                            status === 'present'
                              ? 'border-[#1F6B48] bg-[#1F6B48] text-white'
                              : 'border-[#E6E0D5] bg-[#FFFFFF] text-[#534F49] hover:border-[#1F6B48] hover:text-[#1F6B48]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Present</span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          aria-pressed={status === 'absent'}
                          onClick={() => setStudentMark(student.id, 'absent')}
                          className={`inline-flex h-8.5 items-center gap-1 rounded-md border px-3 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                            status === 'absent'
                              ? 'border-[#B92922] bg-[#B92922] text-white'
                              : 'border-[#E6E0D5] bg-[#FFFFFF] text-[#534F49] hover:border-[#B92922] hover:text-[#B92922]'
                          }`}
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Absent</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </form>
    </FormDrawer>
  );
};
