import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Info, X } from 'lucide-react';
import {
  formatMutationError,
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  CreateTournamentRequest,
  MediaUploadItem,
  UpdateTournamentRequest,
} from '../../types/api';
import { GradingOrTournamentEvent } from '../../types/viewModels';
import {
  dateStringToInputIso,
  inputIsoToAndroidDate,
} from '../../utils/formatters';
import {
  BACKEND_MAX_LENGTHS,
  validateMaxLength,
} from '../../utils/validation';
import {
  FORM_INPUT_CLASS,
  FORM_INPUT_ERROR_CLASS,
  FORM_LABEL_CLASS,
  FORM_TEXTAREA_CLASS,
  FORM_TEXTAREA_ERROR_CLASS,
} from '../../theme/tokens';
import { FormDrawer } from '../ui/FormDrawer';
import { MediaUploader } from '../ui/MediaUploader';

/**
 * Announce Tournament / Edit Championship Event — Exact Android Parity (Section 4.1, 7 controls).
 *
 * UI order:
 * 1. Poster image (MediaUploader on Edit; post-create note on Create)
 * 2. Championship / Tournament Title * (`name`, required nonblank)
 * 3. Event Date * (`date`, DD-MM-YYYY, required, future dates allowed)
 * 4. Venue / Stadium Address * (`venue`, required nonblank)
 * 5. Organizing Body (`organizer`, defaults to Organisation name on Create, optional)
 * 6. Registration Deadline (`registrationDeadline`, clearable DD-MM-YYYY, optional, future allowed)
 * 7. Details, Kata/Kumite Categories & Age Groups (`description`, multiline, optional)
 *
 * Internal scope (`orgId`, `dojoId`, `status: 'upcoming'` on create / preserved on edit)
 * is injected from context and never exposed as an extra input.
 */

interface TournamentFormValues {
  name: string;
  date: string;
  venue: string;
  organizer: string;
  registrationDeadline: string;
  description: string;
}

const TOURNAMENT_VISIBLE_KEYS: ReadonlyArray<keyof TournamentFormValues> = [
  'name',
  'date',
  'venue',
  'organizer',
  'registrationDeadline',
  'description',
];

type TournamentFieldErrors = Partial<
  Record<'name' | 'date' | 'venue' | 'description', string>
>;

function buildInitialTournamentValues(
  tournament: GradingOrTournamentEvent | null,
  defaultOrganizer: string,
): TournamentFormValues {
  if (!tournament) {
    return {
      name: '',
      date: '',
      venue: '',
      organizer: defaultOrganizer,
      registrationDeadline: '',
      description: '',
    };
  }
  const raw = tournament.rawTournament;
  return {
    name: raw?.name ?? tournament.title ?? '',
    date: raw?.date ?? '',
    venue: raw?.venue ?? tournament.venue ?? '',
    organizer: raw?.organizer ?? '',
    registrationDeadline: raw?.registrationDeadline ?? '',
    description: raw?.description ?? '',
  };
}

interface TournamentFormDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  tournament: GradingOrTournamentEvent | null;
  selectedDojoId: string;
  organisationName: string;
  service: DojoFlowDataService;
  orgId: string;
  mediaVersion: number;
  onClose: () => void;
  onSaved: (
    message: string,
    options?: { openEditTournament?: GradingOrTournamentEvent },
  ) => void;
  onPosterUploaded: (item?: MediaUploadItem) => void;
}

const INPUT_CLASS = FORM_INPUT_CLASS;
const INPUT_ERROR_CLASS = FORM_INPUT_ERROR_CLASS;
const TEXTAREA_CLASS = FORM_TEXTAREA_CLASS;
const TEXTAREA_ERROR_CLASS = FORM_TEXTAREA_ERROR_CLASS;
const LABEL_CLASS = FORM_LABEL_CLASS;

export const TournamentFormDrawer: React.FC<TournamentFormDrawerProps> = ({
  open,
  mode,
  tournament,
  selectedDojoId,
  organisationName,
  service,
  orgId,
  mediaVersion,
  onClose,
  onSaved,
  onPosterUploaded,
}) => {
  const isEdit = mode === 'edit' && tournament !== null;
  const sessionKey = `${mode}:${tournament?.id ?? 'new'}`;

  const wasOpenRef = useRef<boolean>(false);
  const loadedSessionKeyRef = useRef<string>(sessionKey);

  const [baselineValues, setBaselineValues] = useState<TournamentFormValues>(
    () => buildInitialTournamentValues(isEdit ? tournament : null, organisationName),
  );
  const [values, setValues] = useState<TournamentFormValues>(() =>
    buildInitialTournamentValues(isEdit ? tournament : null, organisationName),
  );
  const [fieldErrors, setFieldErrors] = useState<TournamentFieldErrors>({});
  const [continueToPoster, setContinueToPoster] = useState(false);
  const [patchSubmitting, setPatchSubmitting] = useState(false);
  const [patchError, setPatchError] = useState<MutationErrorState | null>(null);
  const [posterUploadedInSession, setPosterUploadedInSession] = useState(false);
  const [posterUploading, setPosterUploading] = useState(false);
  const [uploadedPosterUrl, setUploadedPosterUrl] = useState<
    string | undefined
  >(undefined);

  const createSubmit = useIdempotentSubmit('tournament');

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    const targetChanged = open && loadedSessionKeyRef.current !== sessionKey;
    if (justOpened || targetChanged) {
      const fresh = buildInitialTournamentValues(
        isEdit ? tournament : null,
        organisationName,
      );
      setBaselineValues(fresh);
      setValues(fresh);
      setFieldErrors({});
      setContinueToPoster(false);
      setPatchError(null);
      setPatchSubmitting(false);
      setPosterUploadedInSession(false);
      setPosterUploading(false);
      setUploadedPosterUrl(undefined);
      createSubmit.reset();
      loadedSessionKeyRef.current = sessionKey;
    }
    wasOpenRef.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sessionKey]);

  const submitting = isEdit ? patchSubmitting : createSubmit.submitting;
  const activeError = isEdit ? patchError : createSubmit.error;
  const canWrite =
    service.mode === 'api' &&
    Boolean(isEdit ? service.updateTournament : service.createTournament);

  const editDiff = useMemo(() => {
    if (!isEdit) {
      return { patch: {} as UpdateTournamentRequest, hasChanges: true };
    }
    const patch: UpdateTournamentRequest = {};
    for (const key of TOURNAMENT_VISIBLE_KEYS) {
      const nextVal = values[key].trim();
      const prevVal = baselineValues[key].trim();
      if (nextVal !== prevVal) {
        patch[key] = nextVal;
      }
    }
    return { patch, hasChanges: Object.keys(patch).length > 0 };
  }, [isEdit, values, baselineValues]);

  const updateField = (
    key: keyof TournamentFormValues,
    value: string,
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (patchError) setPatchError(null);
    if (createSubmit.error) createSubmit.clearError();
    if (
      key === 'name' ||
      key === 'date' ||
      key === 'venue' ||
      key === 'description'
    ) {
      setFieldErrors((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const setValidationError = (
    message: string,
    nextErrors: TournamentFieldErrors,
  ) => {
    setFieldErrors(nextErrors);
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

    const nextErrors: TournamentFieldErrors = {};
    if (!values.name.trim()) {
      nextErrors.name = 'Championship / Tournament Title is required.';
    } else {
      const nameLengthError = validateMaxLength(
        values.name,
        BACKEND_MAX_LENGTHS.tournamentTitle,
        'Championship / Tournament Title',
      );
      if (nameLengthError) nextErrors.name = nameLengthError;
    }
    if (!values.date.trim()) {
      nextErrors.date = 'Event Date is required.';
    }
    if (!values.venue.trim()) {
      nextErrors.venue = 'Venue / Stadium Address is required.';
    }
    const descriptionLengthError = validateMaxLength(
      values.description,
      BACKEND_MAX_LENGTHS.tournamentDescription,
      'Tournament Details',
    );
    if (descriptionLengthError) {
      nextErrors.description = descriptionLengthError;
    }

    if (Object.keys(nextErrors).length > 0) {
      const first =
        nextErrors.name ??
        nextErrors.date ??
        nextErrors.venue ??
        nextErrors.description ??
        'Please complete the required fields.';
      setValidationError(first, nextErrors);
      return;
    }

    if (!isEdit) {
      if (!service.createTournament) return;
      setFieldErrors({});
      const scopedDojoId = selectedDojoId !== 'all' ? selectedDojoId : '';
      const payload: CreateTournamentRequest = {
        name: values.name.trim(),
        date: values.date.trim(),
        venue: values.venue.trim(),
        status: 'upcoming',
      };
      if (scopedDojoId) payload.dojoId = scopedDojoId;
      if (values.organizer.trim()) payload.organizer = values.organizer.trim();
      if (values.registrationDeadline.trim()) {
        payload.registrationDeadline = values.registrationDeadline.trim();
      }
      if (values.description.trim()) {
        payload.description = values.description.trim();
      }

      const created = await createSubmit.execute((idempotencyKey) =>
        service.createTournament!(orgId, payload, idempotencyKey),
      );
      if (created) {
        onSaved(
          created.replayed
            ? `Tournament "${created.item.title}" already announced (idempotent replay).`
            : `Tournament "${created.item.title}" announced.`,
          {
            openEditTournament: continueToPoster ? created.item : undefined,
          },
        );
        if (!continueToPoster) {
          onClose();
        }
      }
      return;
    }

    if (!service.updateTournament || !tournament) return;
    if (!editDiff.hasChanges) {
      setValidationError('Update at least one field before saving.', {});
      return;
    }

    setPatchSubmitting(true);
    setPatchError(null);
    setFieldErrors({});
    try {
      const updated = await service.updateTournament(
        orgId,
        tournament.id,
        editDiff.patch,
      );
      onSaved(`Tournament "${updated.title}" updated.`);
      onClose();
    } catch (err: unknown) {
      setPatchError(formatMutationError(err));
    } finally {
      setPatchSubmitting(false);
    }
  };

  const eventDojoId =
    tournament?.rawTournament?.dojoId?.trim() ||
    (tournament?.dojoId && tournament.dojoId !== 'all' ? tournament.dojoId : '');
  const posterKind = eventDojoId ? 'dojoEvent' : 'organizationEvent';

  const dateInputIso = dateStringToInputIso(values.date);
  const deadlineInputIso = dateStringToInputIso(values.registrationDeadline);

  return (
    <FormDrawer
      open={open}
      title={isEdit ? 'Edit Championship Event' : 'Announce Tournament'}
      subtitle={
        isEdit
          ? `Editing ${tournament?.title ?? 'event'} · Synchronised with DojoFLOW Android`
          : selectedDojoId === 'all'
            ? 'Scope: Organisation-wide championship'
            : 'Scope: Selected dojo branch event'
      }
      submitting={submitting}
      busy={posterUploading}
      error={activeError}
      submitLabel={isEdit ? 'Save Championship Event' : 'Announce Tournament'}
      submitDisabled={
        !canWrite || posterUploading || (isEdit && !editDiff.hasChanges)
      }
      footerNotice={isEdit && posterUploadedInSession ? 'Poster saved' : null}
      primaryDoneAction={
        isEdit && posterUploadedInSession && !editDiff.hasChanges
      }
      formId="tournament-form"
      onClose={() => {
        if (!submitting && !posterUploading) onClose();
      }}
    >
      <div className="space-y-6">
        {/* Control 1: Poster image */}
        {isEdit && tournament ? (
          <MediaUploader
            service={service}
            orgId={orgId}
            kind={posterKind}
            resourceId={tournament.id}
            dojoId={eventDojoId || undefined}
            currentMediaUrl={uploadedPosterUrl ?? tournament.posterUrl}
            fallbackText={tournament.monthShort}
            label="Poster Image"
            mediaLabel="Poster"
            helperText="JPEG, PNG, or WebP up to 5 MB. Uploaded via authenticated Management API."
            disabled={!canWrite || submitting}
            refreshKey={mediaVersion}
            onUploadingChange={setPosterUploading}
            onUploaded={(item) => {
              setUploadedPosterUrl(item.mediaUrl);
              setPosterUploadedInSession(true);
              onPosterUploaded(item);
            }}
          />
        ) : (
          <div className="rounded-md border border-[#EDE8DE] bg-[#FAF8F4] px-4 py-3.5 text-[12.5px] leading-relaxed text-[#534F49] space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#534F49]" />
              <p>
                <span className="font-semibold text-[#171614]">
                  Poster Image:
                </span>{' '}
                Poster upload unlocks immediately after announcing the event to
                preserve idempotent retry safety.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 pl-6.5 text-[12.5px] font-medium text-[#171614] cursor-pointer">
              <input
                type="checkbox"
                checked={continueToPoster}
                onChange={(e) => setContinueToPoster(e.target.checked)}
                disabled={submitting || !canWrite}
                className="h-4 w-4 rounded border-[#CFC7B8] accent-[#B92922]"
              />
              <span>Open event immediately after announcing to upload poster</span>
            </label>
          </div>
        )}

        <form
          id="tournament-form"
          onSubmit={handleSubmit}
          className="space-y-4"
          noValidate
        >
          <fieldset className="space-y-4" disabled={submitting || !canWrite}>
            {/* Control 2: Championship / Tournament Title * */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="event-name" className={LABEL_CLASS}>
                  Championship / Tournament Title{' '}
                  <span className="text-[#B92922]">*</span>
                </label>
                <span
                  className={`font-mono-tabular text-[11.5px] ${
                    values.name.trim().length >
                    BACKEND_MAX_LENGTHS.tournamentTitle
                      ? 'font-semibold text-[#B92922]'
                      : 'text-[#787268]'
                  }`}
                >
                  {values.name.trim().length}/
                  {BACKEND_MAX_LENGTHS.tournamentTitle}
                </span>
              </div>
              <input
                id="event-name"
                type="text"
                maxLength={BACKEND_MAX_LENGTHS.tournamentTitle}
                required
                aria-invalid={Boolean(fieldErrors.name)}
                value={values.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="e.g. Tamil Nadu State Shotokan Open Championship"
                className={fieldErrors.name ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-[12px] font-medium text-[#B92922]">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Control 3: Event Date * */}
              <div>
                <label htmlFor="event-date" className={LABEL_CLASS}>
                  Event Date <span className="text-[#B92922]">*</span>
                </label>
                <input
                  id="event-date"
                  type="date"
                  required
                  aria-invalid={Boolean(fieldErrors.date)}
                  value={dateInputIso}
                  onChange={(e) =>
                    updateField(
                      'date',
                      e.target.value ? inputIsoToAndroidDate(e.target.value) : '',
                    )
                  }
                  className={`${
                    fieldErrors.date ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } font-mono-tabular`}
                />
                {values.date.trim() && !dateInputIso && (
                  <p className="mt-1 text-[12px] text-[#787268]">
                    Existing date preserved: {values.date}
                  </p>
                )}
                {fieldErrors.date && (
                  <p className="mt-1 text-[12px] font-medium text-[#B92922]">
                    {fieldErrors.date}
                  </p>
                )}
              </div>

              {/* Control 6: Registration Deadline (Clearable) */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="event-deadline" className={LABEL_CLASS}>
                    Registration Deadline
                  </label>
                  {values.registrationDeadline.trim() && (
                    <button
                      type="button"
                      onClick={() => updateField('registrationDeadline', '')}
                      className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#787268] hover:text-[#171614] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
                <input
                  id="event-deadline"
                  type="date"
                  value={deadlineInputIso}
                  onChange={(e) =>
                    updateField(
                      'registrationDeadline',
                      e.target.value ? inputIsoToAndroidDate(e.target.value) : '',
                    )
                  }
                  className={`${INPUT_CLASS} font-mono-tabular`}
                />
                {values.registrationDeadline.trim() && !deadlineInputIso && (
                  <p className="mt-1 text-[12px] text-[#787268]">
                    Existing deadline preserved: {values.registrationDeadline}
                  </p>
                )}
              </div>
            </div>

            {/* Control 4: Venue / Stadium Address * */}
            <div>
              <label htmlFor="event-venue" className={LABEL_CLASS}>
                Venue / Stadium Address{' '}
                <span className="text-[#B92922]">*</span>
              </label>
              <input
                id="event-venue"
                type="text"
                maxLength={300}
                required
                aria-invalid={Boolean(fieldErrors.venue)}
                value={values.venue}
                onChange={(e) => updateField('venue', e.target.value)}
                placeholder="e.g. Nehru Indoor Stadium, Chennai"
                className={fieldErrors.venue ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
              {fieldErrors.venue && (
                <p className="mt-1 text-[12px] font-medium text-[#B92922]">
                  {fieldErrors.venue}
                </p>
              )}
            </div>

            {/* Control 5: Organizing Body */}
            <div>
              <label htmlFor="event-organizer" className={LABEL_CLASS}>
                Organizing Body
              </label>
              <input
                id="event-organizer"
                type="text"
                maxLength={200}
                value={values.organizer}
                onChange={(e) => updateField('organizer', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            {/* Control 7: Details, Kata/Kumite Categories & Age Groups */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="event-description" className={LABEL_CLASS}>
                  Details, Kata/Kumite Categories &amp; Age Groups
                </label>
                <span
                  className={`font-mono-tabular text-[11.5px] ${
                    values.description.trim().length >
                    BACKEND_MAX_LENGTHS.tournamentDescription
                      ? 'font-semibold text-[#B92922]'
                      : 'text-[#787268]'
                  }`}
                >
                  {values.description.trim().length}/
                  {BACKEND_MAX_LENGTHS.tournamentDescription}
                </span>
              </div>
              <textarea
                id="event-description"
                rows={4}
                maxLength={BACKEND_MAX_LENGTHS.tournamentDescription}
                aria-invalid={Boolean(fieldErrors.description)}
                value={values.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Categories, age divisions, weigh-in timings, reporting instructions..."
                className={
                  fieldErrors.description
                    ? TEXTAREA_ERROR_CLASS
                    : TEXTAREA_CLASS
                }
              />
              {fieldErrors.description && (
                <p className="mt-1 text-[12px] font-medium text-[#B92922]">
                  {fieldErrors.description}
                </p>
              )}
            </div>
          </fieldset>
        </form>
      </div>
    </FormDrawer>
  );
};
