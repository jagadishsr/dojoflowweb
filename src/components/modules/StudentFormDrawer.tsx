import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Calculator, Info } from 'lucide-react';
import {
  formatMutationError,
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  CreateStudentRequest,
  StudentStatus,
  UpdateStudentRequest,
} from '../../types/api';
import { Dojo, StudentRecord } from '../../types/viewModels';
import { formatCurrencyAmount, formatIsoDateLocal } from '../../utils/formatters';
import {
  buildStudentPatchPayload,
  computeAgeFromDateOfBirth,
  findPotentialDuplicateStudents,
  parseOptionalStudentAge,
  resolveEditStudentAge,
  STANDARD_FEE_PLANS,
  STANDARD_KARATE_BELTS,
  STUDENT_EDITABLE_STRING_KEYS,
  StudentFormValues,
  validateOptionalEmail,
  validateOptionalIsoDate,
  validateOptionalPhone,
} from '../../utils/validation';
import { FormDrawer } from '../ui/FormDrawer';
import { MediaUploader } from '../ui/MediaUploader';

type StudentFieldErrors = Partial<
  Record<
    | 'dojoId'
    | 'fullName'
    | 'currentBelt'
    | 'email'
    | 'studentMobile'
    | 'parentGuardianMobile'
    | 'emergencyContact'
    | 'age'
    | 'dateOfBirth'
    | 'admissionDate'
    | 'leavingDate',
    string
  >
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
  if (activeDojos.length === 1) {
    return activeDojos[0].id;
  }
  return '';
}

function buildInitialStudentValues(
  student: StudentRecord | null,
  defaultDojoId: string,
): StudentFormValues {
  if (!student) {
    return {
      dojoId: defaultDojoId,
      fullName: '',
      currentBelt: 'White Belt',
      gender: '',
      dateOfBirth: '',
      age: '',
      fatherName: '',
      motherName: '',
      parentGuardianName: '',
      parentGuardianMobile: '',
      studentMobile: '',
      email: '',
      address: '',
      locality: '',
      city: '',
      state: '',
      country: 'India',
      postalCode: '',
      admissionDate: formatIsoDateLocal(new Date()),
      trainingType: '',
      trainingMode: '',
      batchClass: '',
      trainingAddress: '',
      trainingLocation: '',
      onlineMeetingInfo: '',
      studentDesignation: '',
      emergencyContact: '',
      notes: '',
      feePlan: 'Monthly',
      status: 'active',
      leavingDate: '',
      leavingReason: '',
    };
  }

  const raw = student.rawProfile;
  const resolvedStatus: StudentStatus =
    student.apiStatus ??
    ((raw?.status ?? student.status ?? 'active').toLowerCase() === 'inactive'
      ? 'inactive'
      : 'active');

  return {
    dojoId: raw?.dojoId ?? student.dojoId ?? '',
    fullName: raw?.fullName ?? student.name ?? '',
    currentBelt: raw?.currentBelt ?? student.rankLabel ?? '',
    gender: raw?.gender ?? '',
    dateOfBirth: raw?.dateOfBirth ?? student.dateOfBirth ?? '',
    age:
      raw?.age !== undefined && Number.isFinite(raw.age)
        ? String(raw.age)
        : '',
    fatherName: raw?.fatherName ?? '',
    motherName: raw?.motherName ?? '',
    parentGuardianName: raw?.parentGuardianName ?? '',
    parentGuardianMobile:
      raw?.parentGuardianMobile ?? student.parentGuardianMobile ?? '',
    studentMobile: raw?.studentMobile ?? student.studentMobile ?? '',
    email: raw?.email ?? student.email ?? '',
    address: raw?.address ?? '',
    locality: raw?.locality ?? '',
    city: raw?.city ?? '',
    state: raw?.state ?? '',
    country: raw?.country ?? '',
    postalCode: raw?.postalCode ?? '',
    admissionDate: raw?.admissionDate ?? student.admissionDate ?? '',
    trainingType: raw?.trainingType ?? '',
    trainingMode: raw?.trainingMode ?? '',
    batchClass: raw?.batchClass ?? student.batchClass ?? '',
    trainingAddress: raw?.trainingAddress ?? '',
    trainingLocation: raw?.trainingLocation ?? '',
    onlineMeetingInfo: raw?.onlineMeetingInfo ?? '',
    studentDesignation: raw?.studentDesignation ?? '',
    emergencyContact: raw?.emergencyContact ?? '',
    notes: raw?.notes ?? '',
    feePlan: raw?.feePlan ?? student.feePlan ?? '',
    status: resolvedStatus,
    leavingDate: raw?.leavingDate ?? student.leavingDate ?? '',
    leavingReason: raw?.leavingReason ?? student.leavingReason ?? '',
  };
}

function getSelectedPlanRate(
  dojo: Dojo | undefined,
  feePlan: string,
): number | undefined {
  if (!dojo) return undefined;
  switch (feePlan.trim()) {
    case 'Monthly':
      return dojo.monthlyFee;
    case 'Quarterly':
      return dojo.quarterlyFee;
    case 'Half-yearly':
      return dojo.halfYearlyFee;
    case 'Annually':
      return dojo.annuallyFee;
    default:
      return undefined;
  }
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
  currencySymbol: string;
  mediaVersion: number;
  onClose: () => void;
  onSaved: (
    message: string,
    options?: { detail?: string; openEditStudent?: StudentRecord },
  ) => void;
  onPhotoUploaded: () => void;
}

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const INPUT_ERROR_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#C9212B] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#971923] focus:outline-none disabled:bg-[#F7F6F3]';
const TEXTAREA_CLASS =
  'mt-1 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const LABEL_CLASS = 'block text-[12px] font-semibold text-[#555B6A]';

const GENDER_OPTIONS = ['', 'Male', 'Female', 'Other'] as const;
const TRAINING_MODE_OPTIONS = ['', 'In-Person', 'Online', 'Hybrid'] as const;

export const StudentFormDrawer: React.FC<StudentFormDrawerProps> = ({
  open,
  mode,
  student,
  dojos,
  selectedDojoId,
  loadedStudents,
  service,
  orgId,
  currencySymbol,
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

  const [detailStudent, setDetailStudent] = useState<StudentRecord | null>(
    isEdit ? student : null,
  );
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [continueToPhoto, setContinueToPhoto] = useState<boolean>(false);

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

  // Reset form state ONLY when opening the drawer or switching create/edit target.
  // Never overwrite unsaved form edits when a mid-edit photo upload refreshes props.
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
      setDetailStudent(targetStudent);
      setBaselineValues(freshBaseline);
      setBaselineAge(targetStudent?.rawProfile?.age);
      setValues(freshBaseline);
      setFieldErrors({});
      setPatchError(null);
      setPatchSubmitting(false);
      setContinueToPhoto(false);
      createSubmit.reset();
      loadedSessionKeyRef.current = sessionKey;
    }

    wasOpenRef.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sessionKey]);

  // Fetch authoritative full Student detail via GET /students/:studentId on Edit open.
  // If the admin has already started typing before the response returns, keep their
  // unsaved edits intact rather than overwriting them.
  useEffect(() => {
    if (!open || !isEdit || !student || !service.getStudent || service.mode !== 'api') {
      setLoadingDetail(false);
      return;
    }

    const controller = new AbortController();
    setLoadingDetail(true);

    service
      .getStudent(orgId, student.id, controller.signal)
      .then((fresh) => {
        if (controller.signal.aborted) return;
        setDetailStudent(fresh);
        if (!userEditedInSessionRef.current) {
          const freshBaseline = buildInitialStudentValues(fresh, defaultDojoId);
          setBaselineValues(freshBaseline);
          setBaselineAge(fresh.rawProfile?.age);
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

  const selectedDojo = useMemo(
    () => dojos.find((d) => d.id === values.dojoId),
    [dojos, values.dojoId],
  );

  const feePlanOptions = useMemo<string[]>(() => {
    const current = values.feePlan.trim();
    const list: string[] = [...STANDARD_FEE_PLANS];
    if (current && !list.includes(current)) {
      list.unshift(current);
    }
    return list;
  }, [values.feePlan]);

  const genderOptions = useMemo<string[]>(() => {
    const current = values.gender.trim();
    const base: string[] = [...GENDER_OPTIONS];
    if (current && !base.includes(current)) {
      return ['', current, ...GENDER_OPTIONS.filter(Boolean)];
    }
    return base;
  }, [values.gender]);

  const trainingModeOptions = useMemo<string[]>(() => {
    const current = values.trainingMode.trim();
    const base: string[] = [...TRAINING_MODE_OPTIONS];
    if (current && !base.includes(current)) {
      return ['', current, ...TRAINING_MODE_OPTIONS.filter(Boolean)];
    }
    return base;
  }, [values.trainingMode]);

  const editDiffState = useMemo(() => {
    if (!isEdit) {
      return {
        patch: {} as UpdateStudentRequest,
        hasChanges: true,
        ageError: undefined,
      };
    }
    return buildStudentPatchPayload(values, baselineValues, baselineAge);
  }, [isEdit, values, baselineValues, baselineAge]);

  const potentialDuplicates = useMemo(() => {
    if (isEdit || !open) return [];
    return findPotentialDuplicateStudents(
      {
        fullName: values.fullName,
        dojoId: values.dojoId,
        dateOfBirth: values.dateOfBirth,
        parentGuardianMobile: values.parentGuardianMobile,
        studentMobile: values.studentMobile,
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
    values.studentMobile,
    loadedStudents,
  ]);

  const suggestedDobAge = useMemo(
    () => computeAgeFromDateOfBirth(values.dateOfBirth),
    [values.dateOfBirth],
  );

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
      key === 'currentBelt' ||
      key === 'email' ||
      key === 'studentMobile' ||
      key === 'parentGuardianMobile' ||
      key === 'emergencyContact' ||
      key === 'age' ||
      key === 'dateOfBirth' ||
      key === 'admissionDate' ||
      key === 'leavingDate'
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

    const trimmedDojoId = values.dojoId.trim();
    if (!trimmedDojoId) {
      nextFieldErrors.dojoId = 'Please select an assigned dojo branch.';
    } else if (!isEdit) {
      const chosenDojo = dojos.find((d) => d.id === trimmedDojoId);
      if (!chosenDojo || isDojoInactive(chosenDojo)) {
        nextFieldErrors.dojoId =
          'New students must be registered under an active dojo branch.';
      }
    }

    const trimmedFullName = values.fullName.trim();
    if (!trimmedFullName) {
      nextFieldErrors.fullName = 'Student full name is required.';
    }

    const trimmedBelt = values.currentBelt.trim();
    if (!trimmedBelt) {
      nextFieldErrors.currentBelt = 'Current belt rank is required.';
    }

    const emailErr = validateOptionalEmail(values.email, 'Student email');
    if (emailErr) nextFieldErrors.email = emailErr;

    const guardianPhoneErr = validateOptionalPhone(
      values.parentGuardianMobile,
      'Parent/Guardian mobile',
    );
    if (guardianPhoneErr) {
      nextFieldErrors.parentGuardianMobile = guardianPhoneErr;
    }

    const studentPhoneErr = validateOptionalPhone(
      values.studentMobile,
      'Student mobile',
    );
    if (studentPhoneErr) {
      nextFieldErrors.studentMobile = studentPhoneErr;
    }

    const emergencyErr = validateOptionalPhone(
      values.emergencyContact,
      'Emergency contact',
    );
    if (emergencyErr) {
      nextFieldErrors.emergencyContact = emergencyErr;
    }

    const dobErr = validateOptionalIsoDate(
      values.dateOfBirth,
      'Date of birth',
      isEdit ? baselineValues.dateOfBirth : undefined,
    );
    if (dobErr) nextFieldErrors.dateOfBirth = dobErr;

    const admissionErr = validateOptionalIsoDate(
      values.admissionDate,
      'Admission date',
      isEdit ? baselineValues.admissionDate : undefined,
    );
    if (admissionErr) nextFieldErrors.admissionDate = admissionErr;

    if (isEdit) {
      const leavingErr = validateOptionalIsoDate(
        values.leavingDate,
        'Leaving date',
        baselineValues.leavingDate,
      );
      if (leavingErr) nextFieldErrors.leavingDate = leavingErr;
    }

    if (!isEdit) {
      const parsedAge = parseOptionalStudentAge(values.age);
      if (parsedAge.error) {
        nextFieldErrors.age = parsedAge.error;
      }

      if (Object.keys(nextFieldErrors).length > 0) {
        const firstMessage =
          nextFieldErrors.dojoId ??
          nextFieldErrors.fullName ??
          nextFieldErrors.currentBelt ??
          nextFieldErrors.dateOfBirth ??
          nextFieldErrors.age ??
          nextFieldErrors.admissionDate ??
          nextFieldErrors.parentGuardianMobile ??
          nextFieldErrors.studentMobile ??
          nextFieldErrors.email ??
          nextFieldErrors.emergencyContact ??
          'Please correct the highlighted fields.';
        setValidationError(firstMessage, nextFieldErrors);
        return;
      }

      if (!service.createStudent) return;
      setFieldErrors({});

      const createPayload: CreateStudentRequest = {
        dojoId: trimmedDojoId,
        fullName: trimmedFullName,
        currentBelt: trimmedBelt,
        status: values.status,
      };
      for (const field of STUDENT_EDITABLE_STRING_KEYS) {
        if (
          field === 'dojoId' ||
          field === 'fullName' ||
          field === 'currentBelt' ||
          field === 'leavingDate' ||
          field === 'leavingReason'
        ) {
          continue;
        }
        const trimmed = values[field].trim();
        if (trimmed) {
          createPayload[field] = trimmed;
        }
      }
      if (parsedAge.value !== undefined) {
        createPayload.age = parsedAge.value;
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
          ? `Assigned Registration / Roll No.: ${rollDisplay}`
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

    // Edit mode validation & diff-only PATCH
    if (!service.updateStudent || !activeStudent) return;
    const ageCheck = resolveEditStudentAge(values.age, baselineAge);
    if (ageCheck.error) {
      nextFieldErrors.age = ageCheck.error;
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      const firstMessage =
        nextFieldErrors.dojoId ??
        nextFieldErrors.fullName ??
        nextFieldErrors.currentBelt ??
        nextFieldErrors.dateOfBirth ??
        nextFieldErrors.age ??
        nextFieldErrors.admissionDate ??
        nextFieldErrors.leavingDate ??
        nextFieldErrors.parentGuardianMobile ??
        nextFieldErrors.studentMobile ??
        nextFieldErrors.email ??
        nextFieldErrors.emergencyContact ??
        'Please correct the highlighted fields.';
      setValidationError(firstMessage, nextFieldErrors);
      return;
    }

    if (Object.keys(editDiffState.patch).length === 0) {
      setValidationError('Update at least one student field before saving.', {});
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
      setPatchError(formatMutationError(err));
    } finally {
      setPatchSubmitting(false);
    }
  };

  const currencySym = currencySymbol.trim() || '₹';
  const selectedPlanRate = getSelectedPlanRate(selectedDojo, values.feePlan);

  return (
    <FormDrawer
      open={open}
      title={
        isEdit
          ? `Edit Student — ${activeStudent?.name ?? ''}`
          : 'Register New Student'
      }
      subtitle={
        isEdit
          ? 'Updates synchronise directly with DojoFLOW Android and web records.'
          : 'Creates a student record with automatic server-side registration number generation.'
      }
      submitting={submitting}
      error={activeError}
      submitLabel={isEdit ? 'Save Student Changes' : 'Register Student'}
      submitDisabled={!canWrite || (isEdit && !editDiffState.hasChanges)}
      formId="student-form"
      onClose={onClose}
    >
      <div className="space-y-6">
        {/* Read-Only Server Registration Number & Photo Upload (Post-Registration Only) */}
        {isEdit && activeStudent ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-2.5 text-[12px]">
              <div className="flex items-center gap-2 text-[#555B6A]">
                <span className="font-semibold text-[#20232B]">
                  Registration / Roll No.:
                </span>
                <span className="font-mono font-semibold text-[#20232B] tabular-nums">
                  {activeStudent.rollNumber || activeStudent.memberId}
                </span>
              </div>
              <span className="text-[#7B8190]">
                {loadingDetail
                  ? 'Refreshing full profile...'
                  : 'Server-managed · Read-only'}
              </span>
            </div>

            <MediaUploader
              service={service}
              orgId={orgId}
              kind="studentProfile"
              resourceId={activeStudent.id}
              dojoId={activeStudent.dojoId || undefined}
              currentMediaUrl={activeStudent.photoUrl}
              fallbackText={activeStudent.name}
              label="Student Profile Photo"
              helperText="JPEG, PNG, or WebP up to 5 MB. Uploaded via authenticated Management API."
              disabled={!canWrite || submitting}
              refreshKey={mediaVersion}
              onUploaded={() => onPhotoUploaded()}
            />
          </div>
        ) : (
          <div className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-3 text-[12px] text-[#555B6A] space-y-2">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#555B6A]" />
              <div className="space-y-1">
                <p>
                  <span className="font-semibold text-[#20232B]">
                    Registration / Roll Number:
                  </span>{' '}
                  Assigned automatically by the server upon registration.
                </p>
                <p>
                  Student photo upload unlocks immediately after registration
                  completes to preserve idempotent retry safety.
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 pl-6 text-[12px] font-medium text-[#20232B] cursor-pointer">
              <input
                type="checkbox"
                checked={continueToPhoto}
                onChange={(e) => setContinueToPhoto(e.target.checked)}
                disabled={submitting || !canWrite}
                className="h-3.5 w-3.5 rounded border-[#D6D3CC] accent-[#C9212B]"
              />
              <span>Open student profile immediately after registration to upload photo</span>
            </label>
          </div>
        )}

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
                <p className="text-[11.5px] text-[#8C5B18]">
                  Advisory check inspects currently loaded roster records only.
                  You can still proceed if this is a distinct karateka.
                </p>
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
          {/* Section 1: Branch & Registration */}
          <fieldset className="space-y-3.5" disabled={submitting || !canWrite}>
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Branch &amp; Registration
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="student-dojoId" className={LABEL_CLASS}>
                  Assigned Dojo Branch <span className="text-[#C9212B]">*</span>
                </label>
                <select
                  id="student-dojoId"
                  required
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
                      {dojo.name}
                      {isDojoInactive(dojo) ? ' (Archived)' : ''}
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
                    promotions remain untouched under their original branch.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="student-currentBelt" className={LABEL_CLASS}>
                  Current Belt Rank <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="student-currentBelt"
                  type="text"
                  list="dojoflow-standard-belts"
                  maxLength={100}
                  required
                  aria-invalid={Boolean(fieldErrors.currentBelt)}
                  value={values.currentBelt}
                  onChange={(e) => updateField('currentBelt', e.target.value)}
                  placeholder="e.g. White Belt"
                  className={
                    fieldErrors.currentBelt ? INPUT_ERROR_CLASS : INPUT_CLASS
                  }
                />
                <datalist id="dojoflow-standard-belts">
                  {STANDARD_KARATE_BELTS.map((belt) => (
                    <option key={belt} value={belt} />
                  ))}
                </datalist>
                {fieldErrors.currentBelt && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.currentBelt}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="student-admissionDate" className={LABEL_CLASS}>
                  Admission Date
                </label>
                <input
                  id="student-admissionDate"
                  type="date"
                  aria-invalid={Boolean(fieldErrors.admissionDate)}
                  value={
                    /^\d{4}-\d{2}-\d{2}$/.test(values.admissionDate.trim())
                      ? values.admissionDate.trim()
                      : ''
                  }
                  onChange={(e) => updateField('admissionDate', e.target.value)}
                  className={`${
                    fieldErrors.admissionDate ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } tabular-nums`}
                />
                {values.admissionDate.trim() &&
                  !/^\d{4}-\d{2}-\d{2}$/.test(values.admissionDate.trim()) && (
                    <p className="mt-1 text-[11.5px] text-[#7B8190]">
                      Existing Android date preserved:{' '}
                      <span className="font-medium text-[#20232B]">
                        {values.admissionDate}
                      </span>
                    </p>
                  )}
                {fieldErrors.admissionDate && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.admissionDate}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="student-designation" className={LABEL_CLASS}>
                  Designation / Squad Role
                </label>
                <input
                  id="student-designation"
                  type="text"
                  maxLength={100}
                  value={values.studentDesignation}
                  onChange={(e) =>
                    updateField('studentDesignation', e.target.value)
                  }
                  placeholder="e.g. Sempai, Junior Squad"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="student-status" className={LABEL_CLASS}>
                  Membership Status
                </label>
                <select
                  id="student-status"
                  value={values.status}
                  onChange={(e) =>
                    updateField('status', e.target.value as StudentStatus)
                  }
                  className={INPUT_CLASS}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive (Archived)</option>
                </select>
              </div>
            </div>
          </fieldset>

          {/* Section 2: Student Identity */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Student Identity
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="student-fullName" className={LABEL_CLASS}>
                  Full Name <span className="text-[#C9212B]">*</span>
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

              <div>
                <label htmlFor="student-gender" className={LABEL_CLASS}>
                  Gender
                </label>
                <select
                  id="student-gender"
                  value={values.gender}
                  onChange={(e) => updateField('gender', e.target.value)}
                  className={INPUT_CLASS}
                >
                  {genderOptions.map((option) => (
                    <option key={option || 'unset'} value={option}>
                      {option || 'Not specified'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="student-dob" className={LABEL_CLASS}>
                  Date of Birth
                </label>
                <input
                  id="student-dob"
                  type="date"
                  aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                  value={
                    /^\d{4}-\d{2}-\d{2}$/.test(values.dateOfBirth.trim())
                      ? values.dateOfBirth.trim()
                      : ''
                  }
                  onChange={(e) => updateField('dateOfBirth', e.target.value)}
                  className={`${
                    fieldErrors.dateOfBirth ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } tabular-nums`}
                />
                {values.dateOfBirth.trim() &&
                  !/^\d{4}-\d{2}-\d{2}$/.test(values.dateOfBirth.trim()) && (
                    <p className="mt-1 text-[11.5px] text-[#7B8190]">
                      Existing Android DOB preserved:{' '}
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

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="student-age" className={LABEL_CLASS}>
                    Age (Years)
                  </label>
                  {suggestedDobAge !== null &&
                    String(suggestedDobAge) !== values.age.trim() && (
                      <button
                        type="button"
                        onClick={() =>
                          updateField('age', String(suggestedDobAge))
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C9212B] hover:text-[#971923] cursor-pointer"
                      >
                        <Calculator className="h-3 w-3" />
                        <span>Use {suggestedDobAge}</span>
                      </button>
                    )}
                </div>
                <input
                  id="student-age"
                  type="number"
                  min={0}
                  max={120}
                  step={1}
                  aria-invalid={Boolean(fieldErrors.age)}
                  value={values.age}
                  onChange={(e) => updateField('age', e.target.value)}
                  placeholder="e.g. 12"
                  className={`${
                    fieldErrors.age ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } tabular-nums`}
                />
                {fieldErrors.age && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.age}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="student-email" className={LABEL_CLASS}>
                  Email Address
                </label>
                <input
                  id="student-email"
                  type="email"
                  maxLength={200}
                  aria-invalid={Boolean(fieldErrors.email)}
                  value={values.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="e.g. parent@example.com"
                  className={
                    fieldErrors.email ? INPUT_ERROR_CLASS : INPUT_CLASS
                  }
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.email}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Section 3: Family & Emergency Contacts */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Family &amp; Contacts
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="student-fatherName" className={LABEL_CLASS}>
                  Father&apos;s Name
                </label>
                <input
                  id="student-fatherName"
                  type="text"
                  maxLength={150}
                  value={values.fatherName}
                  onChange={(e) => updateField('fatherName', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="student-motherName" className={LABEL_CLASS}>
                  Mother&apos;s Name
                </label>
                <input
                  id="student-motherName"
                  type="text"
                  maxLength={150}
                  value={values.motherName}
                  onChange={(e) => updateField('motherName', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="student-guardianName" className={LABEL_CLASS}>
                  Parent / Guardian Name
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

              <div>
                <label htmlFor="student-guardianMobile" className={LABEL_CLASS}>
                  Parent / Guardian Mobile
                </label>
                <input
                  id="student-guardianMobile"
                  type="tel"
                  maxLength={25}
                  aria-invalid={Boolean(fieldErrors.parentGuardianMobile)}
                  value={values.parentGuardianMobile}
                  onChange={(e) =>
                    updateField('parentGuardianMobile', e.target.value)
                  }
                  placeholder="e.g. +91 98400 12345"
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

              <div>
                <label htmlFor="student-mobile" className={LABEL_CLASS}>
                  Student Mobile
                </label>
                <input
                  id="student-mobile"
                  type="tel"
                  maxLength={25}
                  aria-invalid={Boolean(fieldErrors.studentMobile)}
                  value={values.studentMobile}
                  onChange={(e) => updateField('studentMobile', e.target.value)}
                  className={`${
                    fieldErrors.studentMobile ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } tabular-nums`}
                />
                {fieldErrors.studentMobile && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.studentMobile}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="student-emergencyContact"
                  className={LABEL_CLASS}
                >
                  Emergency Contact
                </label>
                <input
                  id="student-emergencyContact"
                  type="tel"
                  maxLength={25}
                  aria-invalid={Boolean(fieldErrors.emergencyContact)}
                  value={values.emergencyContact}
                  onChange={(e) =>
                    updateField('emergencyContact', e.target.value)
                  }
                  className={`${
                    fieldErrors.emergencyContact
                      ? INPUT_ERROR_CLASS
                      : INPUT_CLASS
                  } tabular-nums`}
                />
                {fieldErrors.emergencyContact && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.emergencyContact}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Section 4: Fee Plan & Dojo INR Rate Preview */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Tuition Fee Plan ({currencySym})
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="student-feePlan" className={LABEL_CLASS}>
                  Assigned Fee Plan
                </label>
                <select
                  id="student-feePlan"
                  value={values.feePlan}
                  onChange={(e) => updateField('feePlan', e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Not assigned</option>
                  {feePlanOptions.map((plan) => (
                    <option key={plan} value={plan}>
                      {plan}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col justify-end">
                <div className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3 py-2 text-[12px]">
                  <p className="text-[#7B8190]">
                    Selected Plan Rate ({selectedDojo?.name ?? 'Select dojo'})
                  </p>
                  <p className="mt-0.5 text-[14px] font-bold text-[#20232B] tabular-nums">
                    {selectedDojo
                      ? selectedPlanRate !== undefined
                        ? formatCurrencyAmount(selectedPlanRate, currencySym)
                        : 'Not configured on dojo'
                      : '—'}
                  </p>
                </div>
              </div>
            </div>

            {selectedDojo && (
              <div className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-2.5 text-[12px] text-[#555B6A]">
                <p className="font-semibold text-[#20232B]">
                  {selectedDojo.name} Standard Fee Schedule
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                  <span>
                    Monthly:{' '}
                    <strong className="text-[#20232B]">
                      {selectedDojo.monthlyFee !== undefined
                        ? formatCurrencyAmount(
                            selectedDojo.monthlyFee,
                            currencySym,
                          )
                        : '—'}
                    </strong>
                  </span>
                  <span>
                    Quarterly:{' '}
                    <strong className="text-[#20232B]">
                      {selectedDojo.quarterlyFee !== undefined
                        ? formatCurrencyAmount(
                            selectedDojo.quarterlyFee,
                            currencySym,
                          )
                        : '—'}
                    </strong>
                  </span>
                  <span>
                    Half-yearly:{' '}
                    <strong className="text-[#20232B]">
                      {selectedDojo.halfYearlyFee !== undefined
                        ? formatCurrencyAmount(
                            selectedDojo.halfYearlyFee,
                            currencySym,
                          )
                        : '—'}
                    </strong>
                  </span>
                  <span>
                    Annually:{' '}
                    <strong className="text-[#20232B]">
                      {selectedDojo.annuallyFee !== undefined
                        ? formatCurrencyAmount(
                            selectedDojo.annuallyFee,
                            currencySym,
                          )
                        : '—'}
                    </strong>
                  </span>
                </div>
              </div>
            )}

            {isFeePlanChangedInEdit && (
              <p className="text-[11.5px] leading-relaxed text-[#555B6A]">
                Updating a student&apos;s fee plan applies going forward and
                never modifies or deletes historical payment records or
                receipts.
              </p>
            )}
          </fieldset>

          {/* Section 5: Training Configuration & Address */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Training &amp; Residential Details
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="student-batchClass" className={LABEL_CLASS}>
                  Batch / Class
                </label>
                <input
                  id="student-batchClass"
                  type="text"
                  maxLength={120}
                  value={values.batchClass}
                  onChange={(e) => updateField('batchClass', e.target.value)}
                  placeholder="e.g. Evening Juniors (6 PM)"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="student-trainingMode" className={LABEL_CLASS}>
                  Training Mode
                </label>
                <select
                  id="student-trainingMode"
                  value={values.trainingMode}
                  onChange={(e) => updateField('trainingMode', e.target.value)}
                  className={INPUT_CLASS}
                >
                  {trainingModeOptions.map((opt) => (
                    <option key={opt || 'unset'} value={opt}>
                      {opt || 'Not specified'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="student-trainingType" className={LABEL_CLASS}>
                  Training Type
                </label>
                <input
                  id="student-trainingType"
                  type="text"
                  maxLength={100}
                  value={values.trainingType}
                  onChange={(e) => updateField('trainingType', e.target.value)}
                  placeholder="e.g. Regular, Private, Kumite"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="student-trainingLocation"
                  className={LABEL_CLASS}
                >
                  Training Location
                </label>
                <input
                  id="student-trainingLocation"
                  type="text"
                  maxLength={150}
                  value={values.trainingLocation}
                  onChange={(e) =>
                    updateField('trainingLocation', e.target.value)
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="student-trainingAddress"
                  className={LABEL_CLASS}
                >
                  Training Address
                </label>
                <input
                  id="student-trainingAddress"
                  type="text"
                  maxLength={300}
                  value={values.trainingAddress}
                  onChange={(e) =>
                    updateField('trainingAddress', e.target.value)
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="student-onlineMeetingInfo"
                  className={LABEL_CLASS}
                >
                  Online Meeting Info
                </label>
                <input
                  id="student-onlineMeetingInfo"
                  type="text"
                  maxLength={300}
                  value={values.onlineMeetingInfo}
                  onChange={(e) =>
                    updateField('onlineMeetingInfo', e.target.value)
                  }
                  placeholder="Optional online session link or notes"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="student-address" className={LABEL_CLASS}>
                  Residential Street Address
                </label>
                <input
                  id="student-address"
                  type="text"
                  maxLength={300}
                  value={values.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="student-locality" className={LABEL_CLASS}>
                  Locality / Area
                </label>
                <input
                  id="student-locality"
                  type="text"
                  maxLength={100}
                  value={values.locality}
                  onChange={(e) => updateField('locality', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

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

              <div>
                <label htmlFor="student-state" className={LABEL_CLASS}>
                  State
                </label>
                <input
                  id="student-state"
                  type="text"
                  maxLength={100}
                  value={values.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="student-country" className={LABEL_CLASS}>
                  Country
                </label>
                <input
                  id="student-country"
                  type="text"
                  maxLength={100}
                  value={values.country}
                  onChange={(e) => updateField('country', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="student-postalCode" className={LABEL_CLASS}>
                  Postal / PIN Code
                </label>
                <input
                  id="student-postalCode"
                  type="text"
                  maxLength={30}
                  value={values.postalCode}
                  onChange={(e) => updateField('postalCode', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="student-notes" className={LABEL_CLASS}>
                  Administrator Notes
                </label>
                <textarea
                  id="student-notes"
                  rows={3}
                  maxLength={1000}
                  value={values.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  placeholder="Medical notes, tournament remarks, or administrative details"
                  className={TEXTAREA_CLASS}
                />
              </div>
            </div>
          </fieldset>

          {/* Section 6: Leaving Metadata (Edit Mode Only — Explicit Admin Control) */}
          {isEdit && (
            <fieldset
              className="space-y-3.5 border-t border-[#EFECE6] pt-5"
              disabled={submitting || !canWrite}
            >
              <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
                Archive &amp; Leaving History
              </legend>
              <p className="text-[12px] text-[#7B8190]">
                Reactivating a student preserves leaving history automatically.
                Edit or clear these fields explicitly here if needed.
              </p>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="student-leavingDate" className={LABEL_CLASS}>
                      Leaving Date
                    </label>
                    {values.leavingDate.trim() && (
                      <button
                        type="button"
                        onClick={() => updateField('leavingDate', '')}
                        className="text-[11px] font-semibold text-[#C9212B] hover:text-[#971923] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    id="student-leavingDate"
                    type="date"
                    aria-invalid={Boolean(fieldErrors.leavingDate)}
                    value={
                      /^\d{4}-\d{2}-\d{2}$/.test(values.leavingDate.trim())
                        ? values.leavingDate.trim()
                        : ''
                    }
                    onChange={(e) => updateField('leavingDate', e.target.value)}
                    className={`${
                      fieldErrors.leavingDate ? INPUT_ERROR_CLASS : INPUT_CLASS
                    } tabular-nums`}
                  />
                  {values.leavingDate.trim() &&
                    !/^\d{4}-\d{2}-\d{2}$/.test(values.leavingDate.trim()) && (
                      <p className="mt-1 text-[11.5px] text-[#7B8190]">
                        Existing date preserved:{' '}
                        <span className="font-medium text-[#20232B]">
                          {values.leavingDate}
                        </span>
                      </p>
                    )}
                  {fieldErrors.leavingDate && (
                    <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                      {fieldErrors.leavingDate}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="student-leavingReason"
                    className={LABEL_CLASS}
                  >
                    Leaving Reason
                  </label>
                  <input
                    id="student-leavingReason"
                    type="text"
                    maxLength={300}
                    value={values.leavingReason}
                    onChange={(e) =>
                      updateField('leavingReason', e.target.value)
                    }
                    placeholder="e.g. Relocated, Academic break"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </fieldset>
          )}
        </form>
      </div>
    </FormDrawer>
  );
};
