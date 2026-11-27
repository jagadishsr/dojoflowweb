import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  CreateAnnouncementRequest,
  CreateScheduleRequest,
  ScheduleEntryDto,
} from '../../types/api';
import { Dojo, Organisation } from '../../types/viewModels';
import {
  addDays,
  dateStringToInputIso,
  formatDateDDMMYYYY,
  formatDateStringDDMMMYYYY,
  getWeekdayShortFromDateString,
  inputIsoToAndroidDate,
  parseStrictCalendarDate,
} from '../../utils/formatters';
import {
  BACKEND_MAX_LENGTHS,
  isEndTimeAfterStartTime,
  validateEntriesJsonMaxLength,
  validateMaxLength,
  WEEKLY_SESSION_ACTIVITY_SUGGESTIONS,
  WHATSAPP_TEMPLATE_FALLBACKS,
} from '../../utils/validation';
import {
  buildPartialBatchErrorState,
  executeSequentialBatchCreate,
  SequentialBatchOutcome,
} from '../../utils/batchSubmit';
import { FormDrawer } from '../ui/FormDrawer';

/**
 * Weekly Schedule Builder (Section 5.2), Weekly Session Editor (Section 5.3),
 * and Share Weekly Schedule (Section 5.5) — Exact Android Parity.
 *
 * - Never hard-deletes existing saved schedules (adheres strictly to zero hard-delete policy).
 * - Saves each draft weekly session via idempotent POST /schedules with Android `entriesJson`.
 * - Share step generates a WhatsApp text preview with copy-to-clipboard and optional
 *   `Save a copy to Announcements` checkbox backed by idempotent POST /announcements.
 */

interface DraftWeeklySession {
  id: string;
  date: string; // DD-MM-YYYY
  startTime: string;
  endTime: string;
  activityTitle: string;
  instructorName: string;
  venue: string;
  /** Internal hidden draft field per Android Section 5.3 (not rendered as input) */
  instructions: string;
}

interface WeeklyScheduleDrawerProps {
  open: boolean;
  dojos: Dojo[];
  selectedDojoId: string;
  organisation: Organisation;
  service: DojoFlowDataService;
  orgId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
  onPartialRefresh?: () => Promise<void> | void;
}

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const TEXTAREA_CLASS =
  'mt-1 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const LABEL_CLASS = 'block text-[12px] font-semibold text-[#555B6A]';

function getWeekPresetRange(preset: 'fri-sun' | 'this-week' | 'next-week'): {
  from: string;
  to: string;
} {
  const today = new Date();
  const dayOfWeek = today.getDay(); // 0=Sun..6=Sat
  if (preset === 'fri-sun') {
    const daysUntilFri = (5 - dayOfWeek + 7) % 7;
    const fri = addDays(today, daysUntilFri);
    const sun = addDays(fri, 2);
    return {
      from: formatDateDDMMYYYY(fri),
      to: formatDateDDMMYYYY(sun),
    };
  }
  const offsetToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const thisMon = addDays(today, offsetToMon);
  if (preset === 'this-week') {
    return {
      from: formatDateDDMMYYYY(thisMon),
      to: formatDateDDMMYYYY(addDays(thisMon, 6)),
    };
  }
  const nextMon = addDays(thisMon, 7);
  return {
    from: formatDateDDMMYYYY(nextMon),
    to: formatDateDDMMYYYY(addDays(nextMon, 6)),
  };
}

export const WeeklyScheduleDrawer: React.FC<WeeklyScheduleDrawerProps> = ({
  open,
  dojos,
  selectedDojoId,
  organisation,
  service,
  orgId,
  onClose,
  onSaved,
  onPartialRefresh,
}) => {
  const activeDojos = useMemo(
    () =>
      dojos.filter(
        (d) => d.apiStatus !== 'inactive' && d.status !== 'Inactive',
      ),
    [dojos],
  );

  const resolvedDojo = useMemo<Dojo | null>(() => {
    if (selectedDojoId && selectedDojoId !== 'all') {
      return dojos.find((d) => d.id === selectedDojoId) ?? null;
    }
    if (activeDojos.length === 1) return activeDojos[0];
    return null;
  }, [selectedDojoId, dojos, activeDojos]);

  const wasOpenRef = useRef<boolean>(false);

  // Builder state (5.2)
  const [step, setStep] = useState<'builder' | 'share'>('builder');
  const [weeklyTitle, setWeeklyTitle] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [sessions, setSessions] = useState<DraftWeeklySession[]>([]);
  const [openShareAfterSave, setOpenShareAfterSave] = useState(false);

  // Session Editor subform state (5.3 — 6 visible fields)
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draftDate, setDraftDate] = useState('');
  const [draftStartTime, setDraftStartTime] = useState('');
  const [draftEndTime, setDraftEndTime] = useState('');
  const [draftActivity, setDraftActivity] = useState('');
  const [draftInstructor, setDraftInstructor] = useState('');
  const [draftVenue, setDraftVenue] = useState('');
  const [editorError, setEditorError] = useState<string | null>(null);

  // Share Weekly Schedule state (5.5 — 5 controls)
  const [shareGreeting, setShareGreeting] = useState('');
  const [shareIntro, setShareIntro] = useState('');
  const [shareInstructions, setShareInstructions] = useState('');
  const [shareClosing, setShareClosing] = useState('');
  const [saveCopyToAnnouncements, setSaveCopyToAnnouncements] = useState(true);
  const [copied, setCopied] = useState(false);
  const [partialOutcome, setPartialOutcome] =
    useState<SequentialBatchOutcome<unknown> | null>(null);
  const committedPayloadsRef = useRef<Map<string, unknown>>(new Map());

  const builderSubmit = useIdempotentSubmit('weekly-schedule');
  const shareSubmit = useIdempotentSubmit('weekly-share');

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const range = getWeekPresetRange('this-week');
      setStep('builder');
      setWeeklyTitle(
        resolvedDojo
          ? `${resolvedDojo.shortName || resolvedDojo.name} Weekly Schedule`
          : 'Weekly Karate Schedule',
      );
      setPeriodStart(range.from);
      setPeriodEnd(range.to);
      setSessions([]);
      setOpenShareAfterSave(false);
      setEditorOpen(false);
      setEditingSessionId(null);
      setEditorError(null);
      setCopied(false);
      setPartialOutcome(null);
      committedPayloadsRef.current = new Map();
      builderSubmit.reset();
      shareSubmit.reset();
    }
    wasOpenRef.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const canWrite = service.mode === 'api' && Boolean(service.createSchedule);

  const initShareDefaults = (
    titleText: string,
    fromDate: string,
    toDate: string,
  ) => {
    const raw = organisation.rawProfile;
    const greeting =
      (raw?.announcementGreeting ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.announcementGreeting;
    const uniform =
      (raw?.defaultUniform ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.defaultUniform;
    const items =
      (raw?.defaultItemsToBring ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.defaultItemsToBring;
    const closing =
      (raw?.announcementClosing ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.announcementClosing;
    const affiliation =
      (raw?.affiliation ?? organisation.affiliation ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.affiliation;

    setShareGreeting(greeting);
    setShareIntro(
      `Here is the ${titleText.trim() || 'Weekly Schedule'} for ${resolvedDojo?.name ?? organisation.name} (${formatDateStringDDMMMYYYY(fromDate)} – ${formatDateStringDDMMMYYYY(toDate)}):`,
    );
    setShareInstructions(`Uniform: ${uniform}\nItems to bring: ${items}`);
    setShareClosing(
      `${closing}\n${organisation.name}${affiliation ? `\n${affiliation}` : ''}`,
    );
    setSaveCopyToAnnouncements(Boolean(service.createAnnouncement));
    setCopied(false);
    shareSubmit.reset();
  };

  const whatsappPreview = useMemo(() => {
    const lines: string[] = [];
    if (shareGreeting.trim()) lines.push(shareGreeting.trim(), '');
    if (shareIntro.trim()) lines.push(shareIntro.trim(), '');
    for (const s of sessions) {
      const wd = getWeekdayShortFromDateString(s.date);
      const dateDisp = formatDateStringDDMMMYYYY(s.date);
      lines.push(
        `• ${wd ? `${wd}, ` : ''}${dateDisp} | ${s.startTime} – ${s.endTime}: ${s.activityTitle}${
          s.venue.trim() ? ` (${s.venue.trim()})` : ''
        }`,
      );
    }
    if (shareInstructions.trim()) {
      lines.push('', shareInstructions.trim());
    }
    if (shareClosing.trim()) {
      lines.push('', shareClosing.trim());
    }
    return lines.join('\n');
  }, [shareGreeting, shareIntro, shareInstructions, shareClosing, sessions]);

  const serializedEntriesJson = useMemo(() => {
    const entries: ScheduleEntryDto[] = sessions.map((s) => ({
      dayOrDate: `${getWeekdayShortFromDateString(s.date) ?? ''} ${s.date}`.trim(),
      sessionTime: `${s.startTime} - ${s.endTime}`,
      activity: s.activityTitle,
      isNoClass: false,
    }));
    return JSON.stringify(entries);
  }, [sessions]);

  const openAddSessionEditor = () => {
    setEditingSessionId(null);
    setDraftDate(periodStart || formatDateDDMMYYYY(new Date()));
    setDraftStartTime('');
    setDraftEndTime('');
    setDraftActivity('');
    setDraftInstructor(organisation.topSenseiName || '');
    setDraftVenue(resolvedDojo?.name || 'Honbu Dojo');
    setEditorError(null);
    setEditorOpen(true);
    if (builderSubmit.error) builderSubmit.clearError();
  };

  const openEditSessionEditor = (session: DraftWeeklySession) => {
    setEditingSessionId(session.id);
    setDraftDate(session.date);
    setDraftStartTime(session.startTime);
    setDraftEndTime(session.endTime);
    setDraftActivity(session.activityTitle);
    setDraftInstructor(session.instructorName);
    setDraftVenue(session.venue);
    setEditorError(null);
    setEditorOpen(true);
  };

  const handleSaveSessionDraft = () => {
    if (!draftDate.trim() || !parseStrictCalendarDate(draftDate)) {
      setEditorError('Session Day / Date must be a valid date.');
      return;
    }
    if (!draftStartTime.trim() || !draftEndTime.trim()) {
      setEditorError('Start Time and End Time are required.');
      return;
    }
    if (!isEndTimeAfterStartTime(draftStartTime, draftEndTime)) {
      setEditorError('End Time must be later than Start Time.');
      return;
    }
    if (!draftActivity.trim()) {
      setEditorError('Class Type / Activity is required.');
      return;
    }

    const nextDraft: DraftWeeklySession = {
      id: editingSessionId ?? `draft-${Date.now()}-${sessions.length + 1}`,
      date: draftDate.trim(),
      startTime: draftStartTime.trim(),
      endTime: draftEndTime.trim(),
      activityTitle: draftActivity.trim(),
      instructorName: draftInstructor.trim(),
      venue: draftVenue.trim(),
      instructions: '',
    };

    if (editingSessionId) {
      setSessions((prev) =>
        prev.map((item) => (item.id === editingSessionId ? nextDraft : item)),
      );
    } else {
      setSessions((prev) => [...prev, nextDraft]);
    }
    setEditorOpen(false);
    setEditingSessionId(null);
    setEditorError(null);
  };

  const handleBuilderSubmit = async (
    event: React.FormEvent,
    triggerShareAfterSave = openShareAfterSave,
  ) => {
    event.preventDefault();
    if (!canWrite || !service.createSchedule || builderSubmit.submitting) return;

    if (!resolvedDojo) {
      builderSubmit.setError({
        code: 'VALIDATION_ERROR',
        message:
          'Select a specific Dojo branch from the top scope selector before saving a weekly schedule.',
      });
      return;
    }
    if (!weeklyTitle.trim()) {
      builderSubmit.setError({
        code: 'VALIDATION_ERROR',
        message: 'Weekly Schedule Title is required.',
      });
      return;
    }
    if (!periodStart.trim() || !periodEnd.trim()) {
      builderSubmit.setError({
        code: 'VALIDATION_ERROR',
        message: 'From Date and To Date are required.',
      });
      return;
    }
    if (sessions.length === 0) {
      builderSubmit.setError({
        code: 'VALIDATION_ERROR',
        message: 'Add at least one training session before saving.',
      });
      return;
    }

    const entriesJson = serializedEntriesJson;
    const entriesJsonError = validateEntriesJsonMaxLength(entriesJson);
    if (entriesJsonError) {
      builderSubmit.setError({
        code: 'VALIDATION_ERROR',
        message: entriesJsonError,
      });
      return;
    }

    const sessionPayloads = sessions.map((s, i) => {
      const weekday = getWeekdayShortFromDateString(s.date);
      const computedTitle = `${weeklyTitle.trim()} — ${s.activityTitle}`;
      const payload: CreateScheduleRequest = {
        dojoId: resolvedDojo.id,
        title: computedTitle,
        startTime: s.startTime,
        endTime: s.endTime,
        startDate: s.date,
        recurrenceType: 'Weekly',
        daysOfWeek: weekday ? [weekday] : [],
        entriesJson,
      };
      if (s.instructorName.trim()) {
        payload.instructorName = s.instructorName.trim();
      }
      if (s.venue.trim()) {
        payload.description = s.venue.trim();
      }
      return {
        label: `Session ${i + 1} (${s.activityTitle}, ${s.date})`,
        payload,
      };
    });

    for (const entry of sessionPayloads) {
      if (entry.payload.title.length > BACKEND_MAX_LENGTHS.scheduleTitle) {
        builderSubmit.setError({
          code: 'VALIDATION_ERROR',
          message: `${entry.label}: combined schedule title must be ${BACKEND_MAX_LENGTHS.scheduleTitle} characters or fewer (currently ${entry.payload.title.length}).`,
        });
        return;
      }
    }

    const outcomeHolder: {
      current: SequentialBatchOutcome<unknown> | null;
    } = { current: null };

    const savedCount = await builderSubmit.execute(async (baseKey) => {
      const outcome = await executeSequentialBatchCreate({
        items: sessionPayloads,
        baseIdempotencyKey: baseKey,
        keyTag: 's',
        getLabel: (entry) => entry.label,
        getPayloadFingerprint: (entry) => JSON.stringify(entry.payload),
        previouslyCommitted: committedPayloadsRef.current,
        submitOne: async (entry, _idx, key) => {
          const res = await service.createSchedule!(orgId, entry.payload, key);
          return res.item;
        },
      });
      outcomeHolder.current = outcome;
      committedPayloadsRef.current = outcome.committedPayloads;

      if (!outcome.completedAll) {
        throw outcome.failed?.rawError ?? new Error('Weekly schedule save failed.');
      }
      return outcome.succeeded.length;
    });

    if (savedCount) {
      setPartialOutcome(null);
      committedPayloadsRef.current = new Map();
      onSaved(
        `Saved weekly schedule "${weeklyTitle.trim()}" (${savedCount} session${
          savedCount > 1 ? 's' : ''
        }).`,
      );
      if (triggerShareAfterSave) {
        initShareDefaults(weeklyTitle, periodStart, periodEnd);
        setStep('share');
      } else {
        onClose();
      }
      return;
    }

    const failedOutcome = outcomeHolder.current;
    if (failedOutcome && !failedOutcome.completedAll) {
      setPartialOutcome(failedOutcome);
      builderSubmit.setError(
        buildPartialBatchErrorState(failedOutcome, 'sessions'),
      );
      if (failedOutcome.newlyCommittedCount > 0) {
        await onPartialRefresh?.();
      }
    }
  };

  const handleShareSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (shareSubmit.submitting) return;

    const noticeTitle = weeklyTitle.trim() || 'Weekly Schedule';
    if (saveCopyToAnnouncements && service.createAnnouncement && resolvedDojo) {
      const titleErr = validateMaxLength(
        noticeTitle,
        BACKEND_MAX_LENGTHS.noticeTitle,
        'Weekly Schedule Title',
      );
      if (titleErr) {
        shareSubmit.setError({ code: 'VALIDATION_ERROR', message: titleErr });
        return;
      }
      const msgErr = validateMaxLength(
        whatsappPreview,
        BACKEND_MAX_LENGTHS.noticeMessage,
        'Announcement Message',
      );
      if (msgErr) {
        shareSubmit.setError({ code: 'VALIDATION_ERROR', message: msgErr });
        return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(whatsappPreview);
        setCopied(true);
      }
    } catch {
      // Clipboard API may be unavailable in restricted frames; proceed safely
    }

    if (saveCopyToAnnouncements && service.createAnnouncement && resolvedDojo) {
      const payload: CreateAnnouncementRequest = {
        dojoId: resolvedDojo.id,
        title: noticeTitle,
        message: whatsappPreview,
        targetAudience: 'Parents & Students',
      };
      const res = await shareSubmit.execute((idempotencyKey) =>
        service.createAnnouncement!(orgId, payload, idempotencyKey),
      );
      if (res) {
        onSaved('Weekly schedule copied and saved to Announcements.');
        onClose();
      }
      return;
    }

    onSaved('Weekly schedule WhatsApp message copied to clipboard.');
    onClose();
  };

  const activeError: MutationErrorState | null =
    step === 'builder' ? builderSubmit.error : shareSubmit.error;

  return (
    <FormDrawer
      open={open}
      title={
        step === 'builder'
          ? 'Weekly Schedule Builder'
          : 'Share Weekly Schedule'
      }
      subtitle={
        step === 'builder'
          ? resolvedDojo
            ? `Dojo branch: ${resolvedDojo.name}`
            : 'Select a specific Dojo branch in the top bar.'
          : 'Compose WhatsApp broadcast and optionally save a copy to Announcements.'
      }
      submitting={
        step === 'builder' ? builderSubmit.submitting : shareSubmit.submitting
      }
      error={activeError}
      submitLabel={
        step === 'builder'
          ? 'Save'
          : saveCopyToAnnouncements
            ? 'Copy & Save to Announcements'
            : 'Copy WhatsApp Message'
      }
      submitDisabled={
        step === 'builder' ? !canWrite || !resolvedDojo || editorOpen : false
      }
      formId={
        step === 'builder' ? 'weekly-builder-form' : 'weekly-share-form'
      }
      onClose={onClose}
    >
      {step === 'builder' ? (
        <form
          id="weekly-builder-form"
          onSubmit={(e) => handleBuilderSubmit(e, false)}
          className="space-y-5"
          noValidate
        >
          {!resolvedDojo && (
            <div className="rounded-lg border border-[#E9D2A6] bg-[#FFFBF2] px-3.5 py-2.5 text-[12px] text-[#7A4B0B]">
              Switch the top dojo selector from{' '}
              <span className="font-semibold">All Dojos</span> to a specific
              dojo branch before building a weekly schedule.
            </div>
          )}

          {/* Header Controls (5.2 — 3 fields + date presets) */}
          <fieldset
            className="space-y-3.5"
            disabled={builderSubmit.submitting || !canWrite}
          >
            <div>
              <label htmlFor="weekly-title" className={LABEL_CLASS}>
                Weekly Schedule Title <span className="text-[#C9212B]">*</span>
              </label>
              <input
                id="weekly-title"
                type="text"
                maxLength={150}
                required
                value={weeklyTitle}
                onChange={(e) => setWeeklyTitle(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'fri-sun', label: 'Fri–Sun' },
                  { id: 'this-week', label: 'This Week' },
                  { id: 'next-week', label: 'Next Week' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    const range = getWeekPresetRange(preset.id);
                    setPeriodStart(range.from);
                    setPeriodEnd(range.to);
                  }}
                  className="rounded-md border border-[#E7E5E0] bg-[#FBFBF9] px-2.5 py-1 text-[11.5px] font-semibold text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B] cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="weekly-from" className={LABEL_CLASS}>
                  From Date <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="weekly-from"
                  type="date"
                  required
                  value={dateStringToInputIso(periodStart)}
                  onChange={(e) =>
                    setPeriodStart(
                      e.target.value ? inputIsoToAndroidDate(e.target.value) : '',
                    )
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="weekly-to" className={LABEL_CLASS}>
                  To Date <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="weekly-to"
                  type="date"
                  required
                  value={dateStringToInputIso(periodEnd)}
                  onChange={(e) =>
                    setPeriodEnd(
                      e.target.value ? inputIsoToAndroidDate(e.target.value) : '',
                    )
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>
          </fieldset>

          {partialOutcome && partialOutcome.succeeded.length > 0 && (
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

          {/* Weekly Sessions Repeater */}
          <div className="space-y-3 border-t border-[#EFECE6] pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
                  Training Sessions ({sessions.length})
                </span>
                {sessions.length > 0 && (
                  <span
                    className={`text-[11px] tabular-nums ${
                      serializedEntriesJson.length >
                      BACKEND_MAX_LENGTHS.entriesJson
                        ? 'font-semibold text-[#C9212B]'
                        : 'text-[#7B8190]'
                    }`}
                  >
                    {serializedEntriesJson.length}/
                    {BACKEND_MAX_LENGTHS.entriesJson} chars
                  </span>
                )}
              </div>
              {!editorOpen && (
                <button
                  type="button"
                  onClick={openAddSessionEditor}
                  disabled={builderSubmit.submitting || !canWrite}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] font-semibold text-[#20232B] hover:border-[#20232B] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Training Session</span>
                </button>
              )}
            </div>

            {serializedEntriesJson.length > BACKEND_MAX_LENGTHS.entriesJson && (
              <p className="rounded-lg border border-[#F1C5C8] bg-[#FDF2F3] px-3 py-2 text-[12px] font-medium text-[#971923]">
                {validateEntriesJsonMaxLength(serializedEntriesJson)}
              </p>
            )}

            {/* Inline Weekly Session Editor (Section 5.3 — Exact 6 visible fields) */}
            {editorOpen && (
              <div className="rounded-xl border border-[#20232B] bg-[#FBFBF9] p-4 space-y-3.5">
                <p className="text-[13px] font-bold text-[#20232B]">
                  {editingSessionId ? 'Edit Session' : 'Add Training Session'}
                </p>

                {editorError && (
                  <p className="rounded-lg border border-[#F1C5C8] bg-[#FDF2F3] px-3 py-2 text-[12px] font-medium text-[#971923]">
                    {editorError}
                  </p>
                )}

                <div>
                  <label htmlFor="ws-date" className={LABEL_CLASS}>
                    Session Day / Date <span className="text-[#C9212B]">*</span>
                  </label>
                  <input
                    id="ws-date"
                    type="date"
                    value={dateStringToInputIso(draftDate)}
                    onChange={(e) => {
                      setDraftDate(
                        e.target.value ? inputIsoToAndroidDate(e.target.value) : '',
                      );
                      setEditorError(null);
                    }}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ws-start" className={LABEL_CLASS}>
                      Start Time <span className="text-[#C9212B]">*</span>
                    </label>
                    <input
                      id="ws-start"
                      type="time"
                      value={draftStartTime}
                      onChange={(e) => {
                        setDraftStartTime(e.target.value);
                        setEditorError(null);
                      }}
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="ws-end" className={LABEL_CLASS}>
                      End Time <span className="text-[#C9212B]">*</span>
                    </label>
                    <input
                      id="ws-end"
                      type="time"
                      value={draftEndTime}
                      onChange={(e) => {
                        setDraftEndTime(e.target.value);
                        setEditorError(null);
                      }}
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ws-activity" className={LABEL_CLASS}>
                    Class Type / Activity <span className="text-[#C9212B]">*</span>
                  </label>
                  <input
                    id="ws-activity"
                    type="text"
                    maxLength={150}
                    value={draftActivity}
                    onChange={(e) => {
                      setDraftActivity(e.target.value);
                      setEditorError(null);
                    }}
                    placeholder="e.g. Kata & Kumite"
                    className={INPUT_CLASS}
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {WEEKLY_SESSION_ACTIVITY_SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => {
                          setDraftActivity(suggestion);
                          setEditorError(null);
                        }}
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                          draftActivity.trim() === suggestion
                            ? 'border-[#C9212B] bg-[#FDF2F3] text-[#971923]'
                            : 'border-[#E7E5E0] bg-[#FFFFFF] text-[#555B6A] hover:border-[#20232B]'
                        }`}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ws-instructor" className={LABEL_CLASS}>
                      Sensei / Instructor
                    </label>
                    <input
                      id="ws-instructor"
                      type="text"
                      maxLength={150}
                      value={draftInstructor}
                      onChange={(e) => setDraftInstructor(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="ws-venue" className={LABEL_CLASS}>
                      Training Venue / Hall
                    </label>
                    <input
                      id="ws-venue"
                      type="text"
                      maxLength={200}
                      value={draftVenue}
                      onChange={(e) => setDraftVenue(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditorOpen(false);
                      setEditingSessionId(null);
                      setEditorError(null);
                    }}
                    className="h-8 rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#555B6A] hover:text-[#20232B] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveSessionDraft}
                    className="h-8 rounded-lg bg-[#20232B] px-3.5 text-[12px] font-semibold text-white hover:bg-[#323642] cursor-pointer"
                  >
                    {editingSessionId ? 'Update Session' : 'Add Session'}
                  </button>
                </div>
              </div>
            )}

            {sessions.length === 0 && !editorOpen ? (
              <div className="rounded-lg border border-dashed border-[#D6D3CC] px-4 py-5 text-center text-[12.5px] text-[#7B8190]">
                No sessions added yet. Click{' '}
                <span className="font-semibold text-[#20232B]">
                  Add Training Session
                </span>{' '}
                to build your weekly timetable.
              </div>
            ) : (
              <div className="space-y-2">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#EFECE6] bg-[#FFFFFF] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#20232B]">
                        {s.activityTitle}
                      </p>
                      <p className="text-[11.5px] text-[#7B8190] tabular-nums">
                        {getWeekdayShortFromDateString(s.date) ?? ''}{' '}
                        {formatDateStringDDMMMYYYY(s.date)} · {s.startTime} –{' '}
                        {s.endTime}
                        {s.venue ? ` · ${s.venue}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditSessionEditor(s)}
                        aria-label="Edit session"
                        className="rounded p-1 text-[#555B6A] hover:bg-[#F7F6F3] hover:text-[#20232B] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSessions((prev) =>
                            prev.filter((item) => item.id !== s.id),
                          )
                        }
                        aria-label="Remove draft session"
                        className="rounded p-1 text-[#971923] hover:bg-[#FDF2F3] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Save & Share trigger per Android 5.2 */}
          <div className="flex justify-end border-t border-[#EFECE6] pt-3">
            <button
              type="button"
              disabled={
                builderSubmit.submitting ||
                !canWrite ||
                !resolvedDojo ||
                editorOpen
              }
              onClick={(e) => {
                setOpenShareAfterSave(true);
                void handleBuilderSubmit(e, true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#20232B] bg-[#FFFFFF] px-3.5 text-[12.5px] font-semibold text-[#20232B] hover:bg-[#F7F6F3] disabled:opacity-45 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Save &amp; Share</span>
            </button>
          </div>
        </form>
      ) : (
        /* Step 2: Share Weekly Schedule (Section 5.5 — exact 5 controls + preview) */
        <form
          id="weekly-share-form"
          onSubmit={handleShareSubmit}
          className="space-y-4"
          noValidate
        >
          <div>
            <label htmlFor="share-greeting" className={LABEL_CLASS}>
              Greeting
            </label>
            <input
              id="share-greeting"
              type="text"
              value={shareGreeting}
              onChange={(e) => setShareGreeting(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="share-intro" className={LABEL_CLASS}>
              Introductory Message
            </label>
            <textarea
              id="share-intro"
              rows={2}
              value={shareIntro}
              onChange={(e) => setShareIntro(e.target.value)}
              className={TEXTAREA_CLASS}
            />
          </div>

          <div>
            <label htmlFor="share-instructions" className={LABEL_CLASS}>
              Additional Instructions
            </label>
            <textarea
              id="share-instructions"
              rows={3}
              value={shareInstructions}
              onChange={(e) => setShareInstructions(e.target.value)}
              className={TEXTAREA_CLASS}
            />
          </div>

          <div>
            <label htmlFor="share-closing" className={LABEL_CLASS}>
              Closing Note
            </label>
            <textarea
              id="share-closing"
              rows={3}
              value={shareClosing}
              onChange={(e) => setShareClosing(e.target.value)}
              className={TEXTAREA_CLASS}
            />
          </div>

          <label className="flex items-center gap-2 text-[12.5px] font-medium text-[#20232B] cursor-pointer">
            <input
              type="checkbox"
              checked={saveCopyToAnnouncements}
              onChange={(e) => setSaveCopyToAnnouncements(e.target.checked)}
              disabled={!service.createAnnouncement}
              className="h-4 w-4 rounded border-[#D6D3CC] accent-[#C9212B]"
            />
            <span>Save a copy to Announcements</span>
          </label>

          {/* Live WhatsApp Preview */}
          <div className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#555B6A]">
                WhatsApp Text Preview
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(whatsappPreview);
                    setCopied(true);
                  } catch {
                    // ignore clipboard error
                  }
                }}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#C9212B] hover:text-[#971923] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap break-words font-sans text-[12px] leading-relaxed text-[#20232B]">
              {whatsappPreview}
            </pre>
          </div>
        </form>
      )}
    </FormDrawer>
  );
};
