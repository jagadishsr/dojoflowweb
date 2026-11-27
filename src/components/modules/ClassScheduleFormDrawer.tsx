import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  formatMutationError,
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  CreateScheduleRequest,
  UpdateScheduleRequest,
} from '../../types/api';
import { ClassSession, Dojo } from '../../types/viewModels';
import {
  dateStringToInputIso,
  formatDateDDMMYYYY,
  getWeekdayShortFromDateString,
  inputIsoToAndroidDate,
} from '../../utils/formatters';
import {
  BACKEND_MAX_LENGTHS,
  isEndTimeAfterStartTime,
  parseTimeToMinutes,
  SCHEDULE_WEEKDAYS,
} from '../../utils/validation';
import {
  buildPartialBatchErrorState,
  executeSequentialBatchCreate,
  SequentialBatchOutcome,
} from '../../utils/batchSubmit';
import { FormDrawer } from '../ui/FormDrawer';

/**
 * Create / Edit Class Schedule — Exact Android Parity (Section 5.1).
 *
 * UI controls & exact Android order:
 * 1. Class / Program Name * (e.g. Kata & Kumite) -> `title` (required trimmed nonblank)
 * 2. Sensei / Instructor Name * -> `instructorName` (default org `topSenseiName`; label has `*`, validation does not require nonblank)
 * 3. Start Date * / Session Date * -> `startDate` (DD-MM-YYYY, default today, future allowed, required nonblank)
 * 4. Batches / Sessions (Sat & Sun Supported) * on Create / Session Timing * on Edit:
 *    - Time inputs (`startTime`, `endTime`) validated with `end > start`
 *    - Conditional `Batch Label` (only when creating and batches.length > 1)
 *    - Conditional `Weekend Day: Sat / Sun / Sat & Sun` (when frequency === 'Weekends' or Sat/Sun selected)
 *    - `+ Add Batch`, `+ Saturday Batch`, `+ Sunday Batch` buttons on Create
 * 5. Training Venue / Hall -> `description` (default selected Dojo name or `Honbu Dojo`)
 * 6. Session Frequency: Regular (`Regular Dojo Training`) / Weekends (`Weekends`) / One-time (`One-time`)
 * 7. Weekday selection (`Mon`–`Sun` chips; hidden for One-time; non-one-time requires >= 1 day)
 *
 * Create saves one schedule per batch via idempotent POST.
 * Edit sends diff-only PATCH preserving untouched fields.
 */

type SessionFrequency = 'Regular Dojo Training' | 'Weekends' | 'One-time';
type WeekendDayScope = 'Sat' | 'Sun' | 'Sat & Sun';

interface BatchSlotDraft {
  id: string;
  startTime: string;
  endTime: string;
  batchLabel: string;
  dayScope: WeekendDayScope;
}

const FREQUENCY_OPTIONS: { value: SessionFrequency; label: string }[] = [
  { value: 'Regular Dojo Training', label: 'Regular' },
  { value: 'Weekends', label: 'Weekends' },
  { value: 'One-time', label: 'One-time' },
];

const WEEKEND_SCOPES: WeekendDayScope[] = ['Sat', 'Sun', 'Sat & Sun'];

function normalizeFrequency(raw?: string): SessionFrequency {
  const lower = (raw ?? '').trim().toLowerCase();
  if (lower.includes('weekend')) return 'Weekends';
  if (lower.includes('one') || lower.includes('once')) return 'One-time';
  return 'Regular Dojo Training';
}

function inferBatchTitleSuffix(slot: BatchSlotDraft, index: number): string {
  const explicit = slot.batchLabel.trim();
  if (explicit) return explicit;
  const startMin = parseTimeToMinutes(slot.startTime);
  if (startMin !== null) {
    if (startMin < 12 * 60) return `Morning Batch ${index + 1}`;
    if (startMin >= 16 * 60) return `Evening Batch ${index + 1}`;
  }
  return `Batch ${index + 1}`;
}

function resolveBatchDays(
  frequency: SessionFrequency,
  selectedDays: string[],
  startDate: string,
  dayScope: WeekendDayScope,
  showWeekendScope: boolean,
): string[] {
  if (frequency === 'One-time') {
    const weekday = getWeekdayShortFromDateString(startDate);
    return weekday ? [weekday] : [];
  }
  if (!showWeekendScope) {
    return [...selectedDays];
  }
  if (dayScope === 'Sat') {
    const nonWeekend = selectedDays.filter((d) => d !== 'Sat' && d !== 'Sun');
    return frequency === 'Weekends' ? ['Sat'] : [...nonWeekend, 'Sat'];
  }
  if (dayScope === 'Sun') {
    const nonWeekend = selectedDays.filter((d) => d !== 'Sat' && d !== 'Sun');
    return frequency === 'Weekends' ? ['Sun'] : [...nonWeekend, 'Sun'];
  }
  const set = new Set(selectedDays);
  set.add('Sat');
  set.add('Sun');
  return SCHEDULE_WEEKDAYS.filter((d) => set.has(d));
}

interface ClassScheduleFormDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  schedule: ClassSession | null;
  dojos: Dojo[];
  selectedDojoId: string;
  defaultInstructorName: string;
  service: DojoFlowDataService;
  orgId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
  onPartialRefresh?: () => Promise<void> | void;
}

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const INPUT_ERROR_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#C9212B] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#971923] focus:outline-none disabled:bg-[#F7F6F3]';
const LABEL_CLASS = 'block text-[12px] font-semibold text-[#555B6A]';

export const ClassScheduleFormDrawer: React.FC<ClassScheduleFormDrawerProps> = ({
  open,
  mode,
  schedule,
  dojos,
  selectedDojoId,
  defaultInstructorName,
  service,
  orgId,
  onClose,
  onSaved,
  onPartialRefresh,
}) => {
  const isEdit = mode === 'edit' && schedule !== null;
  const sessionKey = `${mode}:${schedule?.id ?? 'new'}:${selectedDojoId}`;

  const activeDojos = useMemo(
    () =>
      dojos.filter(
        (d) => d.apiStatus !== 'inactive' && d.status !== 'Inactive',
      ),
    [dojos],
  );

  const resolvedTargetDojo = useMemo<Dojo | null>(() => {
    if (isEdit && schedule) {
      return dojos.find((d) => d.id === schedule.dojoId) ?? null;
    }
    if (selectedDojoId && selectedDojoId !== 'all') {
      return dojos.find((d) => d.id === selectedDojoId) ?? null;
    }
    if (activeDojos.length === 1) {
      return activeDojos[0];
    }
    return null;
  }, [isEdit, schedule, selectedDojoId, dojos, activeDojos]);

  const wasOpenRef = useRef<boolean>(false);
  const loadedKeyRef = useRef<string>(sessionKey);

  const [className, setClassName] = useState('');
  const [instructorName, setInstructorName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [venue, setVenue] = useState('');
  const [frequency, setFrequency] = useState<SessionFrequency>(
    'Regular Dojo Training',
  );
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [batches, setBatches] = useState<BatchSlotDraft[]>([]);

  const [baselineEdit, setBaselineEdit] = useState<{
    title: string;
    instructorName: string;
    startDate: string;
    startTime: string;
    endTime: string;
    description: string;
    recurrenceType: string;
    daysOfWeek: string[];
  } | null>(null);

  const [patchSubmitting, setPatchSubmitting] = useState(false);
  const [patchError, setPatchError] = useState<MutationErrorState | null>(null);
  const [partialOutcome, setPartialOutcome] =
    useState<SequentialBatchOutcome<ClassSession> | null>(null);
  const committedPayloadsRef = useRef<Map<string, ClassSession>>(new Map());

  const createSubmit = useIdempotentSubmit('schedule');

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    const keyChanged = open && loadedKeyRef.current !== sessionKey;
    if (justOpened || keyChanged) {
      const todayAndroid = formatDateDDMMYYYY(new Date());
      const todayWeekday = getWeekdayShortFromDateString(todayAndroid) ?? 'Mon';

      if (isEdit && schedule) {
        const raw = schedule.rawSchedule;
        const initTitle = raw?.title ?? schedule.title ?? '';
        const initInstructor =
          raw?.instructorName ?? schedule.instructorName ?? '';
        const initStartDate = raw?.startDate ?? todayAndroid;
        const initStartTime = raw?.startTime ?? schedule.startTime ?? '';
        const initEndTime = raw?.endTime ?? schedule.endTime ?? '';
        const initVenue = raw?.description ?? '';
        const initFreq = normalizeFrequency(raw?.recurrenceType);
        const initDays =
          Array.isArray(raw?.daysOfWeek) && raw.daysOfWeek.length > 0
            ? raw.daysOfWeek
            : [getWeekdayShortFromDateString(initStartDate) ?? todayWeekday];

        setClassName(initTitle);
        setInstructorName(initInstructor);
        setStartDate(initStartDate);
        setVenue(initVenue);
        setFrequency(initFreq);
        setSelectedDays(initDays);
        setBatches([
          {
            id: 'edit-slot',
            startTime: initStartTime === '--:--' ? '' : initStartTime,
            endTime: initEndTime === '--:--' ? '' : initEndTime,
            batchLabel: '',
            dayScope: 'Sat & Sun',
          },
        ]);
        setBaselineEdit({
          title: initTitle,
          instructorName: initInstructor,
          startDate: initStartDate,
          startTime: initStartTime === '--:--' ? '' : initStartTime,
          endTime: initEndTime === '--:--' ? '' : initEndTime,
          description: initVenue,
          recurrenceType: raw?.recurrenceType ?? initFreq,
          daysOfWeek: Array.isArray(raw?.daysOfWeek) ? raw.daysOfWeek : [],
        });
      } else {
        setClassName('');
        setInstructorName(defaultInstructorName);
        setStartDate(todayAndroid);
        setVenue(resolvedTargetDojo?.name ?? 'Honbu Dojo');
        setFrequency('Regular Dojo Training');
        setSelectedDays([todayWeekday]);
        setBatches([
          {
            id: 'batch-1',
            startTime: '',
            endTime: '',
            batchLabel: '',
            dayScope: 'Sat & Sun',
          },
        ]);
        setBaselineEdit(null);
      }

      setPatchError(null);
      setPatchSubmitting(false);
      setPartialOutcome(null);
      committedPayloadsRef.current = new Map();
      createSubmit.reset();
      loadedKeyRef.current = sessionKey;
    }
    wasOpenRef.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sessionKey]);

  const submitting = isEdit ? patchSubmitting : createSubmit.submitting;
  const activeError = isEdit ? patchError : createSubmit.error;
  const canWrite =
    service.mode === 'api' &&
    Boolean(isEdit ? service.updateSchedule : service.createSchedule);

  const showWeekendScopeControls =
    !isEdit &&
    (frequency === 'Weekends' ||
      selectedDays.includes('Sat') ||
      selectedDays.includes('Sun'));

  const clearErrors = () => {
    if (patchError) setPatchError(null);
    if (createSubmit.error) createSubmit.clearError();
  };

  const handleFrequencyChange = (nextFreq: SessionFrequency) => {
    clearErrors();
    setFrequency(nextFreq);
    if (nextFreq === 'Weekends') {
      setSelectedDays(['Sat', 'Sun']);
    } else if (nextFreq === 'One-time') {
      const wd = getWeekdayShortFromDateString(startDate);
      setSelectedDays(wd ? [wd] : []);
    } else if (selectedDays.length === 0) {
      const wd = getWeekdayShortFromDateString(startDate) ?? 'Mon';
      setSelectedDays([wd]);
    }
  };

  const toggleWeekday = (day: string) => {
    clearErrors();
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const addBatchSlot = (presetScope?: WeekendDayScope) => {
    clearErrors();
    if (presetScope === 'Sat' && !selectedDays.includes('Sat')) {
      setSelectedDays((prev) => [...prev, 'Sat']);
    } else if (presetScope === 'Sun' && !selectedDays.includes('Sun')) {
      setSelectedDays((prev) => [...prev, 'Sun']);
    }
    setBatches((prev) => [
      ...prev,
      {
        id: `batch-${Date.now()}-${prev.length + 1}`,
        startTime: '',
        endTime: '',
        batchLabel:
          presetScope === 'Sat'
            ? 'Saturday Batch'
            : presetScope === 'Sun'
              ? 'Sunday Batch'
              : '',
        dayScope: presetScope ?? 'Sat & Sun',
      },
    ]);
  };

  const removeBatchSlot = (id: string) => {
    clearErrors();
    setBatches((prev) => (prev.length > 1 ? prev.filter((b) => b.id !== id) : prev));
  };

  const updateBatchSlot = <K extends keyof BatchSlotDraft>(
    id: string,
    key: K,
    value: BatchSlotDraft[K],
  ) => {
    clearErrors();
    if (key === 'dayScope') {
      const scope = value as WeekendDayScope;
      setSelectedDays((prev) => {
        const next = new Set(prev);
        if (scope === 'Sat' || scope === 'Sat & Sun') next.add('Sat');
        if (scope === 'Sun' || scope === 'Sat & Sun') next.add('Sun');
        return SCHEDULE_WEEKDAYS.filter((d) => next.has(d));
      });
    }
    setBatches((prev) =>
      prev.map((slot) => (slot.id === id ? { ...slot, [key]: value } : slot)),
    );
  };

  const editDiff = useMemo(() => {
    if (!isEdit || !baselineEdit) {
      return { patch: {} as UpdateScheduleRequest, hasChanges: true };
    }
    const slot = batches[0];
    const patch: UpdateScheduleRequest = {};
    if (className.trim() !== baselineEdit.title.trim()) {
      patch.title = className.trim();
    }
    if (instructorName.trim() !== baselineEdit.instructorName.trim()) {
      patch.instructorName = instructorName.trim();
    }
    if (startDate.trim() !== baselineEdit.startDate.trim()) {
      patch.startDate = startDate.trim();
    }
    if ((slot?.startTime ?? '').trim() !== baselineEdit.startTime.trim()) {
      patch.startTime = (slot?.startTime ?? '').trim();
    }
    if ((slot?.endTime ?? '').trim() !== baselineEdit.endTime.trim()) {
      patch.endTime = (slot?.endTime ?? '').trim();
    }
    if (venue.trim() !== baselineEdit.description.trim()) {
      patch.description = venue.trim();
    }
    if (frequency !== baselineEdit.recurrenceType) {
      patch.recurrenceType = frequency;
    }
    const nextDays =
      frequency === 'One-time'
        ? (() => {
            const wd = getWeekdayShortFromDateString(startDate);
            return wd ? [wd] : [];
          })()
        : SCHEDULE_WEEKDAYS.filter((d) => selectedDays.includes(d));
    if (JSON.stringify(nextDays) !== JSON.stringify(baselineEdit.daysOfWeek)) {
      patch.daysOfWeek = nextDays;
    }

    return { patch, hasChanges: Object.keys(patch).length > 0 };
  }, [
    isEdit,
    baselineEdit,
    batches,
    className,
    instructorName,
    startDate,
    venue,
    frequency,
    selectedDays,
  ]);

  const setValidationError = (message: string) => {
    const err: MutationErrorState = { code: 'VALIDATION_ERROR', message };
    if (isEdit) {
      setPatchError(err);
    } else {
      createSubmit.setError(err);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite || submitting) return;

    const targetDojoId = isEdit
      ? schedule?.dojoId ?? ''
      : resolvedTargetDojo?.id ?? '';

    if (!targetDojoId) {
      setValidationError(
        'Select a specific Dojo branch from the top scope selector before creating a class schedule.',
      );
      return;
    }

    if (!className.trim()) {
      setValidationError('Class / Program Name is required.');
      return;
    }

    if (!startDate.trim()) {
      setValidationError(
        frequency === 'One-time'
          ? 'Session Date is required.'
          : 'Start Date is required.',
      );
      return;
    }

    if (frequency !== 'One-time' && selectedDays.length === 0) {
      setValidationError('Select at least one weekday for recurring classes.');
      return;
    }

    if (batches.length === 0) {
      setValidationError('At least one session batch is required.');
      return;
    }

    for (let i = 0; i < batches.length; i += 1) {
      const slot = batches[i];
      if (!slot.startTime.trim() || !slot.endTime.trim()) {
        setValidationError(
          `Batch ${i + 1}: both start time and end time are required.`,
        );
        return;
      }
      if (!isEndTimeAfterStartTime(slot.startTime, slot.endTime)) {
        setValidationError(
          `Batch ${i + 1}: end time must be later than start time.`,
        );
        return;
      }
      const computedTitle =
        !isEdit && batches.length > 1
          ? `${className.trim()} — ${inferBatchTitleSuffix(slot, i)}`
          : className.trim();
      if (computedTitle.length > BACKEND_MAX_LENGTHS.scheduleTitle) {
        setValidationError(
          `Batch ${i + 1}: combined schedule title must be ${BACKEND_MAX_LENGTHS.scheduleTitle} characters or fewer (currently ${computedTitle.length}).`,
        );
        return;
      }
    }

    if (!isEdit) {
      if (!service.createSchedule) return;

      const batchPayloads = batches.map((slot, i) => {
        const computedTitle =
          batches.length > 1
            ? `${className.trim()} — ${inferBatchTitleSuffix(slot, i)}`
            : className.trim();
        const batchDays = resolveBatchDays(
          frequency,
          selectedDays,
          startDate,
          slot.dayScope,
          showWeekendScopeControls,
        );
        const payload: CreateScheduleRequest = {
          dojoId: targetDojoId,
          title: computedTitle,
          startTime: slot.startTime.trim(),
          endTime: slot.endTime.trim(),
          startDate: startDate.trim(),
          recurrenceType: frequency,
          daysOfWeek: batchDays,
        };
        if (instructorName.trim()) {
          payload.instructorName = instructorName.trim();
        }
        if (venue.trim()) {
          payload.description = venue.trim();
        }
        return {
          label:
            batches.length > 1
              ? `Batch ${i + 1} (${inferBatchTitleSuffix(slot, i)})`
              : computedTitle,
          payload,
        };
      });

      const outcomeHolder: {
        current: SequentialBatchOutcome<ClassSession> | null;
      } = { current: null };

      const completed = await createSubmit.execute(async (baseIdempotencyKey) => {
        const outcome = await executeSequentialBatchCreate({
          items: batchPayloads,
          baseIdempotencyKey,
          keyTag: 'b',
          getLabel: (entry) => entry.label,
          getPayloadFingerprint: (entry) => JSON.stringify(entry.payload),
          previouslyCommitted: committedPayloadsRef.current,
          submitOne: async (entry, _idx, batchKey) => {
            const res = await service.createSchedule!(
              orgId,
              entry.payload,
              batchKey,
            );
            return res.item;
          },
        });
        outcomeHolder.current = outcome;
        committedPayloadsRef.current = outcome.committedPayloads;

        if (!outcome.completedAll) {
          throw outcome.failed?.rawError ?? new Error('Batch creation failed.');
        }
        return outcome.succeeded
          .map((s) => s.item)
          .filter((item): item is ClassSession => Boolean(item));
      });

      if (completed) {
        setPartialOutcome(null);
        committedPayloadsRef.current = new Map();
        onSaved(
          completed.length > 1
            ? `${completed.length} class schedule batches created.`
            : `Class schedule "${completed[0]?.title ?? className.trim()}" created.`,
        );
        onClose();
        return;
      }

      const failedOutcome = outcomeHolder.current;
      if (failedOutcome && !failedOutcome.completedAll) {
        setPartialOutcome(failedOutcome);
        createSubmit.setError(
          buildPartialBatchErrorState(failedOutcome, 'batches'),
        );
        if (failedOutcome.newlyCommittedCount > 0) {
          await onPartialRefresh?.();
        }
      }
      return;
    }

    if (!service.updateSchedule || !schedule) return;
    if (!editDiff.hasChanges) {
      setValidationError('Update at least one schedule field before saving.');
      return;
    }

    setPatchSubmitting(true);
    setPatchError(null);
    try {
      const updated = await service.updateSchedule(
        orgId,
        schedule.id,
        editDiff.patch,
      );
      onSaved(`Class schedule "${updated.title}" updated.`);
      onClose();
    } catch (err: unknown) {
      setPatchError(formatMutationError(err));
    } finally {
      setPatchSubmitting(false);
    }
  };

  const startDateIso = dateStringToInputIso(startDate);

  return (
    <FormDrawer
      open={open}
      title={isEdit ? 'Edit Class Schedule' : 'Create Class Schedule'}
      subtitle={
        resolvedTargetDojo
          ? `Dojo branch: ${resolvedTargetDojo.name}`
          : 'Select a specific Dojo branch in the top bar to assign this schedule.'
      }
      submitting={submitting}
      error={activeError}
      submitLabel={
        isEdit
          ? 'Save Class Schedule'
          : batches.length > 1
            ? `Create ${batches.length} Batches`
            : 'Create Class Schedule'
      }
      submitDisabled={
        !canWrite || !resolvedTargetDojo || (isEdit && !editDiff.hasChanges)
      }
      formId="class-schedule-form"
      onClose={onClose}
    >
      <form
        id="class-schedule-form"
        onSubmit={handleSubmit}
        className="space-y-5"
        noValidate
      >
        {!isEdit && !resolvedTargetDojo && (
          <div className="rounded-lg border border-[#E9D2A6] bg-[#FFFBF2] px-3.5 py-2.5 text-[12px] text-[#7A4B0B]">
            Multiple active dojo branches exist. Switch the top dojo selector from{' '}
            <span className="font-semibold">All Dojos</span> to a specific branch
            before creating a class schedule.
          </div>
        )}

        {!isEdit && partialOutcome && partialOutcome.succeeded.length > 0 && (
          <div
            role="status"
            className="rounded-lg border border-[#D8ECE1] bg-[#F4FBF7] px-3.5 py-2.5 text-[12px] text-[#1F5A3B] space-y-1"
          >
            <p className="font-semibold">
              Already saved ({partialOutcome.succeeded.length}) — list refreshed:
            </p>
            <p>{partialOutcome.succeeded.map((s) => s.label).join(', ')}</p>
            {partialOutcome.failed && (
              <p className="text-[#971923]">
                Failed: <span className="font-semibold">{partialOutcome.failed.label}</span>
                {partialOutcome.remainingLabels.length > 0
                  ? ` · Not attempted: ${partialOutcome.remainingLabels.join(', ')}`
                  : ''}
              </p>
            )}
          </div>
        )}

        <fieldset className="space-y-4" disabled={submitting || !canWrite}>
          {/* 1. Class / Program Name * */}
          <div>
            <label htmlFor="sched-title" className={LABEL_CLASS}>
              Class / Program Name <span className="text-[#C9212B]">*</span>
            </label>
            <input
              id="sched-title"
              type="text"
              maxLength={150}
              required
              value={className}
              onChange={(e) => {
                setClassName(e.target.value);
                clearErrors();
              }}
              placeholder="e.g. Kata & Kumite"
              className={INPUT_CLASS}
            />
          </div>

          {/* 2. Sensei / Instructor Name * */}
          <div>
            <label htmlFor="sched-instructor" className={LABEL_CLASS}>
              Sensei / Instructor Name <span className="text-[#C9212B]">*</span>
            </label>
            <input
              id="sched-instructor"
              type="text"
              maxLength={150}
              value={instructorName}
              onChange={(e) => {
                setInstructorName(e.target.value);
                clearErrors();
              }}
              placeholder="e.g. Shihan Rajeshwar"
              className={INPUT_CLASS}
            />
          </div>

          {/* 3. Start Date * / Session Date * */}
          <div>
            <label htmlFor="sched-startDate" className={LABEL_CLASS}>
              {frequency === 'One-time' ? 'Session Date' : 'Start Date'}{' '}
              <span className="text-[#C9212B]">*</span>
            </label>
            <input
              id="sched-startDate"
              type="date"
              required
              value={startDateIso}
              onChange={(e) => {
                const nextAndroid = e.target.value
                  ? inputIsoToAndroidDate(e.target.value)
                  : '';
                setStartDate(nextAndroid);
                if (frequency === 'One-time' && nextAndroid) {
                  const wd = getWeekdayShortFromDateString(nextAndroid);
                  if (wd) setSelectedDays([wd]);
                }
                clearErrors();
              }}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>

          {/* 4. Batches / Sessions (Create) OR Session Timing (Edit) */}
          <div className="space-y-3 border-t border-[#EFECE6] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
                {isEdit
                  ? 'Session Timing *'
                  : 'Batches / Sessions (Sat & Sun Supported) *'}
              </span>
              {!isEdit && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => addBatchSlot()}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D6D3CC] bg-[#FFFFFF] px-2.5 py-1 text-[11.5px] font-semibold text-[#20232B] hover:border-[#20232B] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Batch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addBatchSlot('Sat')}
                    className="rounded-md border border-[#E7E5E0] bg-[#FBFBF9] px-2 py-1 text-[11.5px] font-semibold text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B] cursor-pointer"
                  >
                    + Saturday Batch
                  </button>
                  <button
                    type="button"
                    onClick={() => addBatchSlot('Sun')}
                    className="rounded-md border border-[#E7E5E0] bg-[#FBFBF9] px-2 py-1 text-[11.5px] font-semibold text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B] cursor-pointer"
                  >
                    + Sunday Batch
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3">
              {batches.map((slot, index) => {
                const invalidTiming =
                  slot.startTime.trim() !== '' &&
                  slot.endTime.trim() !== '' &&
                  !isEndTimeAfterStartTime(slot.startTime, slot.endTime);

                return (
                  <div
                    key={slot.id}
                    className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] p-3.5 space-y-3"
                  >
                    {!isEdit && batches.length > 1 && (
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-bold text-[#20232B]">
                          Batch {index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeBatchSlot(slot.id)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#971923] hover:text-[#C9212B] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`sched-start-${slot.id}`}
                          className={LABEL_CLASS}
                        >
                          Start Time <span className="text-[#C9212B]">*</span>
                        </label>
                        <input
                          id={`sched-start-${slot.id}`}
                          type="time"
                          required
                          value={slot.startTime}
                          onChange={(e) =>
                            updateBatchSlot(slot.id, 'startTime', e.target.value)
                          }
                          className={`${
                            invalidTiming ? INPUT_ERROR_CLASS : INPUT_CLASS
                          } tabular-nums`}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`sched-end-${slot.id}`}
                          className={LABEL_CLASS}
                        >
                          End Time <span className="text-[#C9212B]">*</span>
                        </label>
                        <input
                          id={`sched-end-${slot.id}`}
                          type="time"
                          required
                          value={slot.endTime}
                          onChange={(e) =>
                            updateBatchSlot(slot.id, 'endTime', e.target.value)
                          }
                          className={`${
                            invalidTiming ? INPUT_ERROR_CLASS : INPUT_CLASS
                          } tabular-nums`}
                        />
                      </div>
                    </div>

                    {invalidTiming && (
                      <p className="text-[11.5px] font-medium text-[#C9212B]">
                        End time must be later than start time.
                      </p>
                    )}

                    {/* Conditional Batch Label when creating > 1 batch */}
                    {!isEdit && batches.length > 1 && (
                      <div>
                        <label
                          htmlFor={`sched-label-${slot.id}`}
                          className={LABEL_CLASS}
                        >
                          Batch Label (optional, e.g. Morning Kata / Sunday Evening)
                        </label>
                        <input
                          id={`sched-label-${slot.id}`}
                          type="text"
                          maxLength={80}
                          value={slot.batchLabel}
                          onChange={(e) =>
                            updateBatchSlot(slot.id, 'batchLabel', e.target.value)
                          }
                          placeholder="e.g. Morning Kata"
                          className={INPUT_CLASS}
                        />
                      </div>
                    )}

                    {/* Conditional Weekend Day Scope */}
                    {showWeekendScopeControls && (
                      <div>
                        <span className={LABEL_CLASS}>Weekend Day:</span>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {WEEKEND_SCOPES.map((scope) => {
                            const selected = slot.dayScope === scope;
                            return (
                              <button
                                key={scope}
                                type="button"
                                onClick={() =>
                                  updateBatchSlot(slot.id, 'dayScope', scope)
                                }
                                className={`rounded-md border px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#C9212B] bg-[#FDF2F3] text-[#971923]'
                                    : 'border-[#E7E5E0] bg-[#FFFFFF] text-[#555B6A] hover:border-[#20232B]'
                                }`}
                              >
                                {scope}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5. Training Venue / Hall */}
          <div>
            <label htmlFor="sched-venue" className={LABEL_CLASS}>
              Training Venue / Hall
            </label>
            <input
              id="sched-venue"
              type="text"
              maxLength={200}
              value={venue}
              onChange={(e) => {
                setVenue(e.target.value);
                clearErrors();
              }}
              placeholder="Honbu Dojo"
              className={INPUT_CLASS}
            />
          </div>

          {/* 6. Session Frequency */}
          <div className="border-t border-[#EFECE6] pt-4">
            <span className={LABEL_CLASS}>Session Frequency:</span>
            <div
              className="mt-1.5 flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Session Frequency"
            >
              {FREQUENCY_OPTIONS.map((opt) => {
                const selected = frequency === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleFrequencyChange(opt.value)}
                    className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#C9212B] bg-[#FDF2F3] text-[#971923]'
                        : 'border-[#E7E5E0] bg-[#FFFFFF] text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7. Weekday selection (hidden for One-time) */}
          {frequency !== 'One-time' && (
            <div>
              <span className={LABEL_CLASS}>
                Weekday Selection <span className="text-[#C9212B]">*</span>
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SCHEDULE_WEEKDAYS.map((day) => {
                  const selected = selectedDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleWeekday(day)}
                      className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#C9212B] bg-[#FDF2F3] text-[#971923]'
                          : 'border-[#E7E5E0] bg-[#FFFFFF] text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B]'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </fieldset>
      </form>
    </FormDrawer>
  );
};
