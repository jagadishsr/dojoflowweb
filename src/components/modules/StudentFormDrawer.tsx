import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Info, X } from 'lucide-react';
import {
  formatMutationError,
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  CreateStudentRequest,
  MediaUploadItem,
  UpdateStudentRequest,
} from '../../types/api';
import { Dojo, StudentRecord } from '../../types/viewModels';
import {
  dateStringToInputIso,
  formatDateDDMMYYYY,
  inputIsoToAndroidDate,
  isFutureCalendarDate,
  parseStrictCalendarDate,
} from '../../utils/formatters';
import {
  ANDROID_QUICK_TUITION_PLANS,
  ANDROID_STUDENT_BELT_CHIPS,
  ANDROID_STUDENT_GENDERS,
  ANDROID_TRAINING_MODES,
  buildStudentPatchPayload,
  computeAgeFromDateOfBirth,
  findPotentialDuplicateStudents,
  StudentFormValues,
} from '../../utils/validation';
import { FormDrawer } from '../ui/FormDrawer';
import { MediaUploader } from '../ui/MediaUploader';

/**
 * Register / Edit Karateka Dialog — Exact Android Parity (Section 3.1, 16 displayed controls).
 *
 * Sections & exact UI order:
 * 1. Karateka Identity & Photo:
 *    - Student portrait
 *    - Student Full Name *
 *    - Date of Birth * (DD-MM-YYYY; Create requires parseable non-future; Edit allows blank only if legacy age > 0, rejects future)
 *    - Student ID (Auto) / Student ID (read-only)
 *    - Age (from DOB) (read-only calculated value; legacy age if DOB blank; otherwise Auto)
 *    - Admission / Joining Date (clearable date picker, DD-MM-YYYY, default today, future allowed)
 *    - Gender: chips (Male, Female, Other; default Male)
 *    - Current Belt Rank: chips (White (9th Kyu), Yellow (8th Kyu), Orange, Green, Blue, Purple, Brown, Black; default White (9th Kyu))
 * 2. Parent / Guardian & Emergency:
 *    - Parent / Guardian Full Name
 *    - Mobile (+91...) * (default '+91 ', required trimmed length >= 8)
 *    - Email
 * 3. Branch & Tuition Enrollment:
 *    - Assigned Dojo Branch (shown ONLY when > 1 Dojo; label "{name} — {locality || city}")
 *    - Training Mode: chips (Dojo Regular = DOJO, Private 1-on-1 = PRIVATE, Online = ONLINE; default DOJO)
 *    - Tuition Plan (e.g. Monthly) editable text (default Monthly)
 *    - City (default Chennai)
 *    - Quick tuition plan chips (Monthly, Quarterly, Annual)
 *
 * All non-displayed Android model fields (`studentDesignation`, `fatherName`, `motherName`,
 * `studentMobile`, `emergencyContact`, `address`, `locality`, `state`, `country`,
 * `postalCode`, `trainingType`, `batchClass`, `trainingAddress`, `trainingLocation`,
 * `onlineMeetingInfo`, `notes`, `status`, `leavingDate`, `leavingReason`, `rollNumber`,
 * `photoUrl`, `managingDojoId`) are never displayed and preserved untouched on Edit.
 */

type StudentFieldErrors = Partial<
  Record<'dojoId' | 'fullName' | 'dateOfBirth' | 'parentGuardianMobile', string>
>;

function isDojoInactive(dojo: Dojo): boolean {
  return dojo.apiStatus === 'inactive' || dojo.status === 'Inactive';
}

function resolveDefaultCreateDojoId(
  dojos: Dojo[],
  selectedDojoId: string,
): string {
  const activeDojos = dojos.filter((d) => !isDojoInactive(d));
  if (
    selectedDojoId &&
    selectedDojoId !== 'all' &&
    activeDojos.some((d) => d.id === selectedDojoId)
  ) {
    return selectedDojoId;
  }
  if (activeDojos.length >= 1) {
    return activeDojos[0].id;
  }
  return '';
}

function formatDojoBranchOptionLabel(dojo: Dojo): string {
  const area = dojo.locality?.trim() || dojo.city?.trim() || '';
  const suffix = isDojoInactive(dojo) ? ' (Archived)' : '';
  return area ? `${dojo.name} — ${area}${suffix}` : `${dojo.name}${suffix}`;
}

function buildInitialStudentValues(
  student: StudentRecord | null,
  defaultDojoId: string,
): StudentFormValues {
  if (!student) {
    return {
      dojoId: defaultDojoId,
      fullName: '',
      dateOfBirth: '',
      admissionDate: formatDateDDMMYYYY(new Date()),
      gender: 'Male',
      currentBelt: 'White (9th Kyu)',
      parentGuardianName: '',
      parentGuardianMobile: '+91 ',
      email: '',
      trainingMode: 'DOJO',
      feePlan: 'Monthly',
      city: 'Chennai',
    };
  }

  const raw = student.rawProfile;
  return {
    dojoId: raw?.dojoId || student.dojoId || defaultDojoId,
    fullName: raw?.fullName ?? student.name ?? '',
    dateOfBirth: raw?.dateOfBirth ?? student.dateOfBirth ?? '',
    admissionDate: raw?.admissionDate ?? student.admissionDate ?? '',
    gender: raw?.gender?.trim() || 'Male',
    currentBelt: raw?.currentBelt || student.rankLabel || 'White (9th Kyu)',
    parentGuardianName: raw?.parentGuardianName ?? '',
    parentGuardianMobile:
      raw?.parentGuardianMobile ?? student.parentGuardianMobile ?? '',
    email: raw?.email ?? student.email ?? '',
    trainingMode: raw?.trainingMode?.trim() || 'DOJO',
    feePlan: raw?.feePlan ?? student.feePlan ?? 'Monthly',
    city: raw?.city ?? '',
  };
}

interface StudentFormDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  student: StudentRecord | null;
  dojos: Dojo[];
  selectedDojoId: string;
  loadedStudents: StudentRecord[];
  service: DojoFlowDataService;
  orgId: string;
  mediaVersion: number;
  onClose: () => void;
  onSaved: (
    message: string,
    options?: { detail?: string; openEditStudent?: StudentRecord },
  ) => void;
  onPhotoUploaded: (item?: MediaUploadItem) => void;
}

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3] disabled:text-[#555B6A]';
const INPUT_ERROR_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#C9212B] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#971923] focus:outline-none disabled:bg-[#F7F6F3]';
const LABEL_CLASS = 'block text-[12px] font-semibold text-[#555B6A]';

export const StudentFormDrawer: React.FC<StudentFormDrawerProps> = ({
  open,
  mode,
  student,
  dojos,
  selectedDojoId,
  loadedStudents,
  service,
  orgId,
  mediaVersion,
  onClose,
  onSaved,
  onPhotoUploaded,
}) => {
  const isEdit = mode === 'edit' && student !== null;
  const sessionKey = `${mode}:${student?.id ?? 'new'}`;
  const defaultDojoId = useMemo(
    () => resolveDefaultCreateDojoId(dojos, selectedDojoId),
    [dojos, selectedDojoId],
  );

  const wasOpenRef = useRef<boolean>(false);
  const loadedSessionKeyRef = useRef<string>(sessionKey);
  const userEditedInSessionRef = useRef<boolean>(false);
  const uploadedMediaUrlRef = useRef<string | null>(null);

  const [detailStudent, setDetailStudent] = useState<StudentRecord | null>(
    isEdit ? student : null,
  );
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [continueToPhoto, setContinueToPhoto] = useState<boolean>(false);
  const [photoUploadedInSession, setPhotoUploadedInSession] =
    useState<boolean>(false);
  const [photoUploading, setPhotoUploading] = useState<boolean>(false);

  const [baselineValues, setBaselineValues] = useState<StudentFormValues>(() =>
    buildInitialStudentValues(isEdit ? student : null, defaultDojoId),
  );
  const [baselineAge, setBaselineAge] = useState<number | undefined>(() =>
    isEdit ? student?.rawProfile?.age : undefined,
  );
  const [values, setValues] = useState<StudentFormValues>(() =>
    buildInitialStudentValues(isEdit ? student : null, defaultDojoId),
  );
  const [fieldErrors, setFieldErrors] = useState<StudentFieldErrors>({});
  const [patchSubmitting, setPatchSubmitting] = useState<boolean>(false);
  const [patchError, setPatchError] = useState<MutationErrorState | null>(null);

  const createSubmit = useIdempotentSubmit('student');

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    const targetChangedWhileOpen =
      open && loadedSessionKeyRef.current !== sessionKey;

    if (justOpened || targetChangedWhileOpen) {
      const targetStudent = isEdit ? student : null;
      const freshBaseline = buildInitialStudentValues(
        targetStudent,
        defaultDojoId,
      );
      userEditedInSessionRef.current = false;
      uploadedMediaUrlRef.current = null;
      setDetailStudent(targetStudent);
      setBaselineValues(freshBaseline);
      setBaselineAge(targetStudent?.rawProfile?.age);
      setValues(freshBaseline);
      setFieldErrors({});
      setPatchError(null);
      setPatchSubmitting(false);
      setContinueToPhoto(false);
      setPhotoUploadedInSession(false);
      setPhotoUploading(false);
      createSubmit.reset();
      loadedSessionKeyRef.current = sessionKey;
    }

    wasOpenRef.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sessionKey]);

  // Fetch authoritative full Student detail via GET /students/:studentId on Edit open.
  useEffect(() => {
    if (
      !open ||
      !isEdit ||
      !student ||
      !service.getStudent ||
      service.mode !== 'api'
    ) {
      setLoadingDetail(false);
      return;
    }

    const controller = new AbortController();
    setLoadingDetail(true);

    service
      .getStudent(orgId, student.id, controller.signal)
      .then((fresh) => {
        if (controller.signal.aborted) return;
        const syncedFresh = uploadedMediaUrlRef.current
          ? { ...fresh, photoUrl: uploadedMediaUrlRef.current }
          : fresh;
        setDetailStudent(syncedFresh);
        if (!userEditedInSessionRef.current) {
          const freshBaseline = buildInitialStudentValues(
            syncedFresh,
            defaultDojoId,
          );
          setBaselineValues(freshBaseline);
          setBaselineAge(syncedFresh.rawProfile?.age);
          setValues(freshBaseline);
        }
      })
      .catch(() => {
        // Fallback gracefully to the mapped roster row DTO already in state
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingDetail(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [open, isEdit, student?.id, orgId, service, defaultDojoId]);

  const activeStudent = isEdit ? (detailStudent ?? student) : null;
  const submitting = isEdit ? patchSubmitting : createSubmit.submitting;
  const activeError = isEdit ? patchError : createSubmit.error;
  const canWrite =
    service.mode === 'api' &&
    Boolean(isEdit ? service.updateStudent : service.createStudent);

  const selectableDojos = useMemo(() => {
    const active = dojos.filter((d) => !isDojoInactive(d));
    if (!isEdit) return active;
    const currentDojoId = baselineValues.dojoId || activeStudent?.dojoId || '';
    if (currentDojoId && !active.some((d) => d.id === currentDojoId)) {
      const archivedCurrent = dojos.find((d) => d.id === currentDojoId);
      if (archivedCurrent) {
        return [archivedCurrent, ...active];
      }
    }
    return active;
  }, [dojos, isEdit, baselineValues.dojoId, activeStudent?.dojoId]);

  const showDojoSelector = selectableDojos.length > 1;

  const computedAge = useMemo(
    () => computeAgeFromDateOfBirth(values.dateOfBirth),
    [values.dateOfBirth],
  );

  const displayedAgeText = useMemo(() => {
    if (computedAge !== null) return `${computedAge} yrs`;
    if (
      isEdit &&
      !values.dateOfBirth.trim() &&
      baselineAge !== undefined &&
      baselineAge > 0
    ) {
      return `${baselineAge} yrs`;
    }
    return 'Auto';
  }, [computedAge, isEdit, values.dateOfBirth, baselineAge]);

  const genderChips = useMemo(() => {
    const list: string[] = [...ANDROID_STUDENT_GENDERS];
    const current = values.gender.trim();
    if (current && !list.includes(current)) {
      list.unshift(current);
    }
    return list;
  }, [values.gender]);

  const beltChips = useMemo(() => {
    const list: string[] = [...ANDROID_STUDENT_BELT_CHIPS];
    const current = values.currentBelt.trim();
    if (current && !list.includes(current)) {
      list.unshift(current);
    }
    return list;
  }, [values.currentBelt]);

  const trainingModeChips = useMemo(() => {
    const list: { value: string; label: string }[] = [...ANDROID_TRAINING_MODES];
    const current = values.trainingMode.trim();
    if (current && !list.some((item) => item.value === current)) {
      list.unshift({ value: current, label: current });
    }
    return list;
  }, [values.trainingMode]);

  const editDiffState = useMemo(() => {
    if (!isEdit) {
      return {
        patch: {} as UpdateStudentRequest,
        hasChanges: true,
      };
    }
    return buildStudentPatchPayload(
      values,
      baselineValues,
      computedAge,
      baselineAge,
    );
  }, [isEdit, values, baselineValues, computedAge, baselineAge]);

  const potentialDuplicates = useMemo(() => {
    if (isEdit || !open) return [];
    return findPotentialDuplicateStudents(
      {
        fullName: values.fullName,
        dojoId: values.dojoId,
        dateOfBirth: values.dateOfBirth,
        parentGuardianMobile: values.parentGuardianMobile,
      },
      loadedStudents,
    );
  }, [
    isEdit,
    open,
    values.fullName,
    values.dojoId,
    values.dateOfBirth,
    values.parentGuardianMobile,
    loadedStudents,
  ]);

  const isDojoChangedInEdit =
    isEdit &&
    values.dojoId.trim() !== '' &&
    values.dojoId.trim() !== baselineValues.dojoId.trim();

  const isFeePlanChangedInEdit =
    isEdit && values.feePlan.trim() !== baselineValues.feePlan.trim();

  const updateField = <K extends keyof StudentFormValues>(
    key: K,
    value: StudentFormValues[K],
  ) => {
    userEditedInSessionRef.current = true;
    setValues((prev) => ({ ...prev, [key]: value }));
    if (patchError) setPatchError(null);
    if (createSubmit.error) createSubmit.clearError();

    if (
      key === 'dojoId' ||
      key === 'fullName' ||
      key === 'dateOfBirth' ||
      key === 'parentGuardianMobile'
    ) {
      const errorKey: keyof StudentFieldErrors = key;
      setFieldErrors((prev) => {
        if (!prev[errorKey]) return prev;
        const next = { ...prev };
        delete next[errorKey];
        return next;
      });
    }
  };

  const setValidationError = (
    message: string,
    nextFieldErrors: StudentFieldErrors,
  ) => {
    setFieldErrors(nextFieldErrors);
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

    const nextFieldErrors: StudentFieldErrors = {};

    const resolvedDojoId =
      values.dojoId.trim() ||
      (selectableDojos.length === 1 ? selectableDojos[0].id : '');
    if (!resolvedDojoId) {
      nextFieldErrors.dojoId = 'Assigned Dojo Branch is required.';
    } else if (!isEdit) {
      const chosenDojo = dojos.find((d) => d.id === resolvedDojoId);
      if (!chosenDojo || isDojoInactive(chosenDojo)) {
        nextFieldErrors.dojoId =
          'New karatekas must be registered under an active dojo branch.';
      }
    }

    const trimmedFullName = values.fullName.trim();
    if (!trimmedFullName) {
      nextFieldErrors.fullName = 'Student Full Name is required.';
    }

    const trimmedDob = values.dateOfBirth.trim();
    if (!isEdit) {
      if (!trimmedDob || !parseStrictCalendarDate(trimmedDob)) {
        nextFieldErrors.dateOfBirth =
          'Date of Birth is required (valid calendar date).';
      } else if (isFutureCalendarDate(trimmedDob)) {
        nextFieldErrors.dateOfBirth = 'Date of Birth cannot be in the future.';
      }
    } else {
      const hasLegacyAge = baselineAge !== undefined && baselineAge > 0;
      if (!trimmedDob) {
        if (!hasLegacyAge) {
          nextFieldErrors.dateOfBirth =
            'Date of Birth is required when no legacy age is recorded.';
        }
      } else if (
        trimmedDob !== baselineValues.dateOfBirth.trim() &&
        !parseStrictCalendarDate(trimmedDob)
      ) {
        nextFieldErrors.dateOfBirth = 'Date of Birth must be a valid date.';
      } else if (
        parseStrictCalendarDate(trimmedDob) &&
        isFutureCalendarDate(trimmedDob)
      ) {
        nextFieldErrors.dateOfBirth = 'Date of Birth cannot be in the future.';
      }
    }

    const trimmedMobile = values.parentGuardianMobile.trim();
    if (trimmedMobile.length < 8) {
      nextFieldErrors.parentGuardianMobile =
        'Mobile number must be at least 8 characters.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      const firstMessage =
        nextFieldErrors.fullName ??
        nextFieldErrors.dateOfBirth ??
        nextFieldErrors.parentGuardianMobile ??
        nextFieldErrors.dojoId ??
        'Please correct the highlighted fields.';
      setValidationError(firstMessage, nextFieldErrors);
      return;
    }

    if (!isEdit) {
      if (!service.createStudent) return;
      setFieldErrors({});

      const createPayload: CreateStudentRequest = {
        dojoId: resolvedDojoId,
        fullName: trimmedFullName,
        currentBelt: values.currentBelt.trim() || 'White (9th Kyu)',
        dateOfBirth: trimmedDob,
        gender: values.gender.trim() || 'Male',
        parentGuardianMobile: trimmedMobile,
        trainingMode: values.trainingMode.trim() || 'DOJO',
        status: 'active',
      };
      if (computedAge !== null) {
        createPayload.age = computedAge;
      }
      if (values.admissionDate.trim()) {
        createPayload.admissionDate = values.admissionDate.trim();
      }
      if (values.parentGuardianName.trim()) {
        createPayload.parentGuardianName = values.parentGuardianName.trim();
      }
      if (values.email.trim()) {
        createPayload.email = values.email.trim();
      }
      if (values.feePlan.trim()) {
        createPayload.feePlan = values.feePlan.trim();
      }
      if (values.city.trim()) {
        createPayload.city = values.city.trim();
      }

      const created = await createSubmit.execute((idempotencyKey) =>
        service.createStudent!(orgId, createPayload, idempotencyKey),
      );
      if (created) {
        const rollDisplay = created.item.rollNumber || created.item.memberId;
        const message = created.replayed
          ? `Student "${created.item.name}" already registered (idempotent replay).`
          : `Student "${created.item.name}" registered.`;
        const detail = rollDisplay
          ? `Assigned Student ID: ${rollDisplay}`
          : undefined;
        onSaved(message, {
          detail,
          openEditStudent: continueToPhoto ? created.item : undefined,
        });
        if (!continueToPhoto) {
          onClose();
        }
      }
      return;
    }

    // Edit mode: diff-only PATCH strictly over visible Android fields
    if (!service.updateStudent || !activeStudent) return;

    if (Object.keys(editDiffState.patch).length === 0) {
      setValidationError('Update at least one field before saving.', {});
      return;
    }

    setPatchSubmitting(true);
    setPatchError(null);
    setFieldErrors({});
    try {
      const updated = await service.updateStudent(
        orgId,
        activeStudent.id,
        editDiffState.patch,
      );
      onSaved(`Student "${updated.name}" updated.`);
      onClose();
    } catch (err: unknown) {
      const formatted = formatMutationError(err);
      if (formatted.code === 'PHOTO_TRANSFER_REQUIRED') {
        setFieldErrors((prev) => ({
          ...prev,
          dojoId:
            'Existing student photo is linked to the previous dojo branch. Resolve the photo before transferring branches.',
        }));
        setPatchError({
          code: 'PHOTO_TRANSFER_REQUIRED',
          status: formatted.status ?? 409,
          requestId: formatted.requestId,
          retryable: false,
          message:
            'Cannot transfer this student to another dojo branch while an existing student photo is linked to the previous branch. Resolve the existing student photo before retrying the dojo transfer. Your other form edits have been preserved.',
        });
      } else {
        setPatchError(formatted);
      }
    } finally {
      setPatchSubmitting(false);
    }
  };

  const dobInputIso = dateStringToInputIso(values.dateOfBirth);
  const admissionInputIso = dateStringToInputIso(values.admissionDate);
  const todayIso = dateStringToInputIso(formatDateDDMMYYYY(new Date()));

  const handleDrawerClose = () => {
    if (submitting || photoUploading) return;
    onClose();
  };

  return (
    <FormDrawer
      open={open}
      title={isEdit ? 'Edit Karateka Profile' : 'Register New Karateka'}
      subtitle={
        isEdit
          ? `Editing ${activeStudent?.name ?? 'Karateka'}${loadingDetail ? ' · Refreshing...' : ''}`
          : 'Creates a student record with automatic server-side Student ID generation.'
      }
      submitting={submitting}
      busy={photoUploading}
      error={activeError}
      submitLabel={isEdit ? 'Save Karateka Profile' : 'Register Karateka'}
      submitDisabled={
        !canWrite || photoUploading || (isEdit && !editDiffState.hasChanges)
      }
      footerNotice={isEdit && photoUploadedInSession ? 'Photo saved' : null}
      primaryDoneAction={
        isEdit && photoUploadedInSession && !editDiffState.hasChanges
      }
      formId="student-form"
      onClose={handleDrawerClose}
    >
      <div className="space-y-6">
        {/* Non-blocking Duplicate Advisory Warning (Create Mode — Loaded Roster Only) */}
        {!isEdit && potentialDuplicates.length > 0 && (
          <div
            role="status"
            className="rounded-lg border border-[#E9D2A6] bg-[#FFFBF2] px-3.5 py-3 text-[12px] text-[#7A4B0B]"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B46312]" />
              <div className="min-w-0 space-y-1">
                <p className="font-semibold text-[#7A4B0B]">
                  Possible duplicate found in currently loaded roster
                </p>
                <ul className="list-disc space-y-0.5 pl-4 text-[#6B4410]">
                  {potentialDuplicates.slice(0, 3).map((match) => (
                    <li key={match.id}>
                      <span className="font-semibold">{match.name}</span> ·{' '}
                      <span className="tabular-nums">{match.memberId}</span> ·{' '}
                      {match.dojoName} ({match.status ?? 'active'})
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        <form
          id="student-form"
          onSubmit={handleSubmit}
          className="space-y-6"
          noValidate
        >
          {/* Section 1: Karateka Identity & Photo */}
          <fieldset className="space-y-3.5" disabled={submitting || !canWrite}>
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Karateka Identity &amp; Photo
            </legend>

            {/* Control 1: Student portrait */}
            {isEdit && activeStudent ? (
              <MediaUploader
                service={service}
                orgId={orgId}
                kind="studentProfile"
                resourceId={activeStudent.id}
                dojoId={activeStudent.dojoId || undefined}
                currentMediaUrl={activeStudent.photoUrl}
                fallbackText={activeStudent.name}
                label="Student Portrait"
                mediaLabel="Student Photo"
                helperText="JPEG, PNG, or WebP up to 5 MB. Uploaded via authenticated Management API."
                disabled={!canWrite || submitting}
                refreshKey={mediaVersion}
                onUploadingChange={setPhotoUploading}
                onUploaded={(item) => {
                  uploadedMediaUrlRef.current = item.mediaUrl;
                  setPhotoUploadedInSession(true);
                  setDetailStudent((prev) =>
                    prev
                      ? { ...prev, photoUrl: item.mediaUrl }
                      : activeStudent
                        ? { ...activeStudent, photoUrl: item.mediaUrl }
                        : prev,
                  );
                  onPhotoUploaded(item);
                }}
              />
            ) : (
              <div className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-3 text-[12px] text-[#555B6A] space-y-2">
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#555B6A]" />
                  <p>
                    <span className="font-semibold text-[#20232B]">
                      Student Portrait:
                    </span>{' '}
                    Photo upload unlocks immediately after registration completes
                    to preserve idempotent retry safety.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 pl-6 text-[12px] font-medium text-[#20232B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={continueToPhoto}
                    onChange={(e) => setContinueToPhoto(e.target.checked)}
                    disabled={submitting || !canWrite}
                    className="h-3.5 w-3.5 rounded border-[#D6D3CC] accent-[#C9212B]"
                  />
                  <span>
                    Open profile immediately after registration to upload photo
                  </span>
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Control 2: Student Full Name * */}
              <div className="sm:col-span-2">
                <label htmlFor="student-fullName" className={LABEL_CLASS}>
                  Student Full Name <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="student-fullName"
                  type="text"
                  maxLength={150}
                  required
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  value={values.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder="e.g. Aarav Subramanian"
                  className={
                    fieldErrors.fullName ? INPUT_ERROR_CLASS : INPUT_CLASS
                  }
                />
                {fieldErrors.fullName && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.fullName}
                  </p>
                )}
              </div>

              {/* Control 3: Date of Birth * */}
              <div>
                <label htmlFor="student-dob" className={LABEL_CLASS}>
                  Date of Birth <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="student-dob"
                  type="date"
                  max={todayIso}
                  aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                  value={dobInputIso}
                  onChange={(e) => {
                    const nextAndroid = e.target.value
                      ? inputIsoToAndroidDate(e.target.value)
                      : '';
                    updateField('dateOfBirth', nextAndroid);
                  }}
                  className={`${
                    fieldErrors.dateOfBirth ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } tabular-nums`}
                />
                {values.dateOfBirth.trim() && !dobInputIso && (
                  <p className="mt-1 text-[11.5px] text-[#7B8190]">
                    Existing DOB preserved:{' '}
                    <span className="font-medium text-[#20232B]">
                      {values.dateOfBirth}
                    </span>
                  </p>
                )}
                {fieldErrors.dateOfBirth && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.dateOfBirth}
                  </p>
                )}
              </div>

              {/* Control 4: Student ID (Auto) / Student ID (Read-Only) */}
              <div>
                <label htmlFor="student-id-readonly" className={LABEL_CLASS}>
                  {isEdit ? 'Student ID' : 'Student ID (Auto)'}
                </label>
                <input
                  id="student-id-readonly"
                  type="text"
                  disabled
                  readOnly
                  value={
                    isEdit
                      ? activeStudent?.rollNumber ||
                        activeStudent?.memberId ||
                        '—'
                      : 'Assigned automatically on save'
                  }
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>

              {/* Control 5: Age (from DOB) (Read-Only Calculated) */}
              <div>
                <label htmlFor="student-age-readonly" className={LABEL_CLASS}>
                  Age (from DOB)
                </label>
                <input
                  id="student-age-readonly"
                  type="text"
                  disabled
                  readOnly
                  value={displayedAgeText}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              {/* Control 6: Admission / Joining Date (Clearable) */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="student-admissionDate" className={LABEL_CLASS}>
                    Admission / Joining Date
                  </label>
                  {values.admissionDate.trim() && (
                    <button
                      type="button"
                      onClick={() => updateField('admissionDate', '')}
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#7B8190] hover:text-[#20232B] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
                <input
                  id="student-admissionDate"
                  type="date"
                  value={admissionInputIso}
                  onChange={(e) => {
                    const nextAndroid = e.target.value
                      ? inputIsoToAndroidDate(e.target.value)
                      : '';
                    updateField('admissionDate', nextAndroid);
                  }}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
                {values.admissionDate.trim() && !admissionInputIso && (
                  <p className="mt-1 text-[11.5px] text-[#7B8190]">
                    Existing date preserved:{' '}
                    <span className="font-medium text-[#20232B]">
                      {values.admissionDate}
                    </span>
                  </p>
                )}
              </div>

              {/* Control 7: Gender chips */}
              <div className="sm:col-span-2">
                <span className={LABEL_CLASS}>Gender:</span>
                <div
                  className="mt-1.5 flex flex-wrap gap-2"
                  role="radiogroup"
                  aria-label="Gender"
                >
                  {genderChips.map((option) => {
                    const selected = values.gender.trim() === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => updateField('gender', option)}
                        className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                          selected
                            ? 'border-[#C9212B] bg-[#FDF2F3] text-[#971923]'
                            : 'border-[#E7E5E0] bg-[#FFFFFF] text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B]'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Control 8: Current Belt Rank chips */}
              <div className="sm:col-span-2">
                <span className={LABEL_CLASS}>Current Belt Rank:</span>
                <div
                  className="mt-1.5 flex flex-wrap gap-2"
                  role="radiogroup"
                  aria-label="Current Belt Rank"
                >
                  {beltChips.map((belt) => {
                    const selected = values.currentBelt.trim() === belt;
                    return (
                      <button
                        key={belt}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => updateField('currentBelt', belt)}
                        className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                          selected
                            ? 'border-[#C9212B] bg-[#FDF2F3] text-[#971923]'
                            : 'border-[#E7E5E0] bg-[#FFFFFF] text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B]'
                        }`}
                      >
                        {belt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </fieldset>

          {/* Section 2: Parent / Guardian & Emergency */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Parent / Guardian &amp; Emergency
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Control 9: Parent / Guardian Full Name */}
              <div className="sm:col-span-2">
                <label htmlFor="student-guardianName" className={LABEL_CLASS}>
                  Parent / Guardian Full Name
                </label>
                <input
                  id="student-guardianName"
                  type="text"
                  maxLength={150}
                  value={values.parentGuardianName}
                  onChange={(e) =>
                    updateField('parentGuardianName', e.target.value)
                  }
                  className={INPUT_CLASS}
                />
              </div>

              {/* Control 10: Mobile (+91...) * */}
              <div>
                <label htmlFor="student-guardianMobile" className={LABEL_CLASS}>
                  Mobile (+91...) <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="student-guardianMobile"
                  type="tel"
                  maxLength={25}
                  required
                  aria-invalid={Boolean(fieldErrors.parentGuardianMobile)}
                  value={values.parentGuardianMobile}
                  onChange={(e) =>
                    updateField('parentGuardianMobile', e.target.value)
                  }
                  placeholder="+91 98400 12345"
                  className={`${
                    fieldErrors.parentGuardianMobile
                      ? INPUT_ERROR_CLASS
                      : INPUT_CLASS
                  } tabular-nums`}
                />
                {fieldErrors.parentGuardianMobile && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.parentGuardianMobile}
                  </p>
                )}
              </div>

              {/* Control 11: Email */}
              <div>
                <label htmlFor="student-email" className={LABEL_CLASS}>
                  Email
                </label>
                <input
                  id="student-email"
                  type="email"
                  maxLength={200}
                  value={values.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </fieldset>

          {/* Section 3: Branch & Tuition Enrollment */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Branch &amp; Tuition Enrollment
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Control 12: Assigned Dojo Branch (ONLY when > 1 Dojo) */}
              {showDojoSelector && (
                <div className="sm:col-span-2">
                  <label htmlFor="student-dojoId" className={LABEL_CLASS}>
                    Assigned Dojo Branch
                  </label>
                  <select
                    id="student-dojoId"
                    aria-invalid={Boolean(fieldErrors.dojoId)}
                    value={values.dojoId}
                    onChange={(e) => updateField('dojoId', e.target.value)}
                    className={
                      fieldErrors.dojoId ? INPUT_ERROR_CLASS : INPUT_CLASS
                    }
                  >
                    <option value="">Select a dojo branch...</option>
                    {selectableDojos.map((dojo) => (
                      <option key={dojo.id} value={dojo.id}>
                        {formatDojoBranchOptionLabel(dojo)}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.dojoId && (
                    <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                      {fieldErrors.dojoId}
                    </p>
                  )}
                  {isDojoChangedInEdit && (
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#555B6A]">
                      Changing dojo branch applies to future sessions and fee
                      previews. Historical payments, attendance records, and belt
                      promotions remain untouched.
                    </p>
                  )}
                </div>
              )}

              {/* Control 13: Training Mode chips */}
              <div className="sm:col-span-2">
                <span className={LABEL_CLASS}>Training Mode:</span>
                <div
                  className="mt-1.5 flex flex-wrap gap-2"
                  role="radiogroup"
                  aria-label="Training Mode"
                >
                  {trainingModeChips.map((item) => {
                    const selected = values.trainingMode.trim() === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => updateField('trainingMode', item.value)}
                        className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                          selected
                            ? 'border-[#C9212B] bg-[#FDF2F3] text-[#971923]'
                            : 'border-[#E7E5E0] bg-[#FFFFFF] text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Control 14: Tuition Plan (e.g. Monthly) */}
              <div>
                <label htmlFor="student-feePlan" className={LABEL_CLASS}>
                  Tuition Plan (e.g. Monthly)
                </label>
                <input
                  id="student-feePlan"
                  type="text"
                  maxLength={100}
                  value={values.feePlan}
                  onChange={(e) => updateField('feePlan', e.target.value)}
                  placeholder="Monthly"
                  className={INPUT_CLASS}
                />
                {isFeePlanChangedInEdit && (
                  <p className="mt-1.5 text-[11.5px] text-[#555B6A]">
                    Previously recorded fee payments remain unchanged.
                  </p>
                )}
              </div>

              {/* Control 15: City */}
              <div>
                <label htmlFor="student-city" className={LABEL_CLASS}>
                  City
                </label>
                <input
                  id="student-city"
                  type="text"
                  maxLength={100}
                  value={values.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              {/* Control 16: Quick tuition plan chips */}
              <div
                className="sm:col-span-2 flex flex-wrap gap-1.5"
                role="group"
                aria-label="Quick tuition plan selections"
              >
                {ANDROID_QUICK_TUITION_PLANS.map((plan) => {
                  const selected = values.feePlan.trim() === plan;
                  return (
                    <button
                      key={plan}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => updateField('feePlan', plan)}
                      className={`rounded-md border px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                        selected
                          ? 'border-[#C9212B] bg-[#FDF2F3] text-[#971923]'
                          : 'border-[#E7E5E0] bg-[#FBFBF9] text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B]'
                      }`}
                    >
                      {plan}
                    </button>
                  );
                })}
              </div>
            </div>
          </fieldset>
        </form>
      </div>
    </FormDrawer>
  );
};
