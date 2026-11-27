import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMutationError,
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  CreateDojoRequest,
  MediaUploadItem,
  UpdateDojoRequest,
} from '../../types/api';
import { Dojo } from '../../types/viewModels';
import {
  resolveAndroidDojoFeeOnCreate,
  resolveEditFeeTier,
  validateOptionalEmail,
} from '../../utils/validation';
import { FormDrawer } from '../ui/FormDrawer';
import { MediaUploader } from '../ui/MediaUploader';

/**
 * Establish / Edit Dojo Branch Dialog — Exact Android Parity (Section 2.1, 13 controls).
 *
 * Sections & exact UI order:
 * 1. Dojo Brand Logo (MediaUploader on Edit; post-create note on Create)
 * 2. Branch Identity: Branch Full Name *, Code * (uppercased), Head Instructor -> assignedShihanUids[0]
 * 3. Facility & Location: Facility / Building Address, Locality / Area *, PIN Code (max 10), City (default Chennai), State (default Tamil Nadu)
 * 4. Contact Information: Contact Phone, Branch Email
 * 5. Standard Fee Structure: Monthly Fee (default 500), Quarterly Fee (default 1400)
 * 6. Branch Status: Display-only (Active on create; existing status on edit)
 *
 * Non-displayed Android fields (`cityCode`, `country`, `openingDate`, `halfYearlyFee`,
 * `annuallyFee`, extra `assignedShihanUids.slice(1)`, `status`) are preserved untouched on Edit.
 */

interface DojoFormValues {
  name: string;
  shortName: string;
  headInstructor: string;
  address: string;
  locality: string;
  postalCode: string;
  city: string;
  state: string;
  contactNumber: string;
  email: string;
  monthlyFee: string;
  quarterlyFee: string;
}

function buildInitialDojoValues(dojo: Dojo | null): DojoFormValues {
  if (!dojo) {
    return {
      name: '',
      shortName: '',
      headInstructor: '',
      address: '',
      locality: '',
      postalCode: '',
      city: 'Chennai',
      state: 'Tamil Nadu',
      contactNumber: '',
      email: '',
      monthlyFee: '500',
      quarterlyFee: '1400',
    };
  }

  return {
    name: dojo.name ?? '',
    shortName: (dojo.shortName ?? '').toUpperCase(),
    headInstructor: dojo.assignedShihanUids?.[0] ?? '',
    address: dojo.address ?? '',
    locality: dojo.locality ?? '',
    postalCode: dojo.postalCode ?? '',
    city: dojo.city ?? '',
    state: dojo.state ?? '',
    contactNumber: dojo.contactNumber ?? '',
    email: dojo.email ?? '',
    monthlyFee: dojo.monthlyFee !== undefined ? String(dojo.monthlyFee) : '',
    quarterlyFee:
      dojo.quarterlyFee !== undefined ? String(dojo.quarterlyFee) : '',
  };
}

type DojoFieldErrors = Partial<
  Record<
    'name' | 'shortName' | 'locality' | 'email' | 'monthlyFee' | 'quarterlyFee',
    string
  >
>;

interface DojoFeeBaseline {
  monthlyFee?: number;
  quarterlyFee?: number;
}

const DOJO_VISIBLE_STRING_KEYS: ReadonlyArray<
  keyof Pick<
    UpdateDojoRequest,
    | 'name'
    | 'shortName'
    | 'address'
    | 'locality'
    | 'postalCode'
    | 'city'
    | 'state'
    | 'contactNumber'
    | 'email'
  >
> = [
  'name',
  'shortName',
  'address',
  'locality',
  'postalCode',
  'city',
  'state',
  'contactNumber',
  'email',
];

function buildFeeBaseline(dojo: Dojo | null): DojoFeeBaseline {
  if (!dojo) return {};
  return {
    monthlyFee: dojo.monthlyFee,
    quarterlyFee: dojo.quarterlyFee,
  };
}

function buildUpdatedAssignedShihanUids(
  nextHeadInstructor: string,
  existingUids: string[],
): string[] {
  const trimmed = nextHeadInstructor.trim();
  const tail = existingUids.slice(1);
  if (!trimmed) {
    return tail;
  }
  return [trimmed, ...tail];
}

interface DojoFormDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  dojo: Dojo | null;
  existingDojos: Dojo[];
  service: DojoFlowDataService;
  orgId: string;
  currencySymbol: string;
  mediaVersion: number;
  onClose: () => void;
  onSaved: (message: string) => void;
  onLogoUploaded: (item?: MediaUploadItem) => void;
}

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const INPUT_ERROR_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#C9212B] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#971923] focus:outline-none disabled:bg-[#F7F6F3]';
const LABEL_CLASS = 'block text-[12px] font-semibold text-[#555B6A]';

export const DojoFormDrawer: React.FC<DojoFormDrawerProps> = ({
  open,
  mode,
  dojo,
  existingDojos,
  service,
  orgId,
  currencySymbol,
  mediaVersion,
  onClose,
  onSaved,
  onLogoUploaded,
}) => {
  const isEdit = mode === 'edit' && dojo !== null;
  const sessionKey = `${mode}:${dojo?.id ?? 'new'}`;

  const wasOpenRef = useRef<boolean>(false);
  const loadedSessionKeyRef = useRef<string>(sessionKey);

  const [baselineValues, setBaselineValues] = useState<DojoFormValues>(() =>
    buildInitialDojoValues(isEdit ? dojo : null),
  );
  const [feeBaseline, setFeeBaseline] = useState<DojoFeeBaseline>(() =>
    buildFeeBaseline(isEdit ? dojo : null),
  );
  const [baselineAssignedUids, setBaselineAssignedUids] = useState<string[]>(
    () => (isEdit && dojo?.assignedShihanUids ? [...dojo.assignedShihanUids] : []),
  );
  const [values, setValues] = useState<DojoFormValues>(() =>
    buildInitialDojoValues(isEdit ? dojo : null),
  );
  const [fieldErrors, setFieldErrors] = useState<DojoFieldErrors>({});
  const [patchSubmitting, setPatchSubmitting] = useState(false);
  const [patchError, setPatchError] = useState<MutationErrorState | null>(null);
  const [logoUploadedInSession, setLogoUploadedInSession] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [uploadedLogoUrl, setUploadedLogoUrl] = useState<string | undefined>(
    undefined,
  );

  const createSubmit = useIdempotentSubmit('dojo');

  // Reset form state ONLY when transitioning closed -> open or switching
  // create/edit target so uploading a Dojo logo mid-edit preserves typed fields.
  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    const targetChangedWhileOpen =
      open && loadedSessionKeyRef.current !== sessionKey;

    if (justOpened || targetChangedWhileOpen) {
      const targetDojo = isEdit ? dojo : null;
      const freshBaseline = buildInitialDojoValues(targetDojo);
      setBaselineValues(freshBaseline);
      setFeeBaseline(buildFeeBaseline(targetDojo));
      setBaselineAssignedUids(
        targetDojo?.assignedShihanUids ? [...targetDojo.assignedShihanUids] : [],
      );
      setValues(freshBaseline);
      setFieldErrors({});
      setPatchError(null);
      setPatchSubmitting(false);
      setLogoUploadedInSession(false);
      setLogoUploading(false);
      setUploadedLogoUrl(undefined);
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
    Boolean(isEdit ? service.updateDojo : service.createDojo);

  const editDiffState = useMemo(() => {
    if (!isEdit) {
      return { patch: {} as UpdateDojoRequest, hasChanges: true };
    }
    const patch: UpdateDojoRequest = {};
    for (const key of DOJO_VISIBLE_STRING_KEYS) {
      const nextVal =
        key === 'shortName'
          ? values[key].trim().toUpperCase()
          : values[key].trim();
      const prevVal =
        key === 'shortName'
          ? baselineValues[key].trim().toUpperCase()
          : baselineValues[key].trim();
      if (nextVal !== prevVal) {
        patch[key] = nextVal;
      }
    }

    if (
      values.headInstructor.trim() !== baselineValues.headInstructor.trim()
    ) {
      patch.assignedShihanUids = buildUpdatedAssignedShihanUids(
        values.headInstructor,
        baselineAssignedUids,
      );
    }

    const monthly = resolveEditFeeTier(
      values.monthlyFee,
      feeBaseline.monthlyFee,
      'Monthly Fee',
    );
    if (monthly.changed) patch.monthlyFee = monthly.value;

    const quarterly = resolveEditFeeTier(
      values.quarterlyFee,
      feeBaseline.quarterlyFee,
      'Quarterly Fee',
    );
    if (quarterly.changed) patch.quarterlyFee = quarterly.value;

    const hasFeeValidationError = Boolean(monthly.error || quarterly.error);

    return {
      patch,
      hasChanges: Object.keys(patch).length > 0 || hasFeeValidationError,
    };
  }, [isEdit, values, baselineValues, feeBaseline, baselineAssignedUids]);

  const updateField = <K extends keyof DojoFormValues>(
    key: K,
    rawValue: DojoFormValues[K],
  ) => {
    let nextValue = rawValue;
    if (key === 'shortName') {
      nextValue = (rawValue as string).toUpperCase() as DojoFormValues[K];
    } else if (key === 'postalCode') {
      nextValue = (rawValue as string).slice(0, 10) as DojoFormValues[K];
    }

    setValues((prev) => ({ ...prev, [key]: nextValue }));
    if (patchError) setPatchError(null);
    if (createSubmit.error) createSubmit.clearError();
    if (
      key === 'name' ||
      key === 'shortName' ||
      key === 'locality' ||
      key === 'email' ||
      key === 'monthlyFee' ||
      key === 'quarterlyFee'
    ) {
      const errorKey: keyof DojoFieldErrors = key;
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
    nextFieldErrors: DojoFieldErrors,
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

    const nextFieldErrors: DojoFieldErrors = {};
    const trimmedName = values.name.trim();
    const trimmedCode = values.shortName.trim().toUpperCase();
    const trimmedLocality = values.locality.trim();

    if (!trimmedName) {
      nextFieldErrors.name = 'Branch Full Name is required.';
    } else {
      const duplicateName = existingDojos.some(
        (other) =>
          other.id !== dojo?.id &&
          other.name.trim().toLowerCase() === trimmedName.toLowerCase(),
      );
      if (duplicateName) {
        nextFieldErrors.name =
          'A dojo branch with this name already exists in this organisation.';
      }
    }

    if (!trimmedCode) {
      nextFieldErrors.shortName = 'Code is required.';
    } else {
      const duplicateCode = existingDojos.some(
        (other) =>
          other.id !== dojo?.id &&
          (other.shortName ?? '').trim().toUpperCase() === trimmedCode,
      );
      if (duplicateCode) {
        nextFieldErrors.shortName =
          'A dojo branch with this code already exists in this organisation.';
      }
    }

    if (!trimmedLocality) {
      nextFieldErrors.locality = 'Locality / Area is required.';
    }

    const emailError = validateOptionalEmail(values.email, 'Branch Email');
    if (emailError) {
      nextFieldErrors.email = emailError;
    }

    if (!isEdit) {
      if (Object.keys(nextFieldErrors).length > 0) {
        const firstMessage =
          nextFieldErrors.name ??
          nextFieldErrors.shortName ??
          nextFieldErrors.locality ??
          nextFieldErrors.email ??
          'Please correct the highlighted fields.';
        setValidationError(firstMessage, nextFieldErrors);
        return;
      }

      if (!service.createDojo) return;
      setFieldErrors({});

      const createPayload: CreateDojoRequest = {
        name: trimmedName,
        shortName: trimmedCode,
        locality: trimmedLocality,
        status: 'active',
        monthlyFee: resolveAndroidDojoFeeOnCreate(values.monthlyFee, 500),
        quarterlyFee: resolveAndroidDojoFeeOnCreate(values.quarterlyFee, 1400),
      };

      const trimmedHead = values.headInstructor.trim();
      if (trimmedHead) {
        createPayload.assignedShihanUids = [trimmedHead];
      }
      if (values.address.trim()) createPayload.address = values.address.trim();
      if (values.postalCode.trim()) {
        createPayload.postalCode = values.postalCode.trim().slice(0, 10);
      }
      if (values.city.trim()) createPayload.city = values.city.trim();
      if (values.state.trim()) createPayload.state = values.state.trim();
      if (values.contactNumber.trim()) {
        createPayload.contactNumber = values.contactNumber.trim();
      }
      if (values.email.trim()) createPayload.email = values.email.trim();

      const created = await createSubmit.execute((idempotencyKey) =>
        service.createDojo!(orgId, createPayload, idempotencyKey),
      );
      if (created) {
        onSaved(
          created.replayed
            ? `Dojo "${created.item.name}" already recorded (idempotent replay).`
            : `Dojo "${created.item.name}" created.`,
        );
        onClose();
      }
      return;
    }

    // Edit mode validation & diff-only PATCH
    if (!service.updateDojo || !dojo) return;
    const monthly = resolveEditFeeTier(
      values.monthlyFee,
      feeBaseline.monthlyFee,
      'Monthly Fee',
    );
    if (monthly.error) nextFieldErrors.monthlyFee = monthly.error;
    const quarterly = resolveEditFeeTier(
      values.quarterlyFee,
      feeBaseline.quarterlyFee,
      'Quarterly Fee',
    );
    if (quarterly.error) nextFieldErrors.quarterlyFee = quarterly.error;

    if (Object.keys(nextFieldErrors).length > 0) {
      const firstMessage =
        nextFieldErrors.name ??
        nextFieldErrors.shortName ??
        nextFieldErrors.locality ??
        nextFieldErrors.email ??
        nextFieldErrors.monthlyFee ??
        nextFieldErrors.quarterlyFee ??
        'Please correct the highlighted fields.';
      setValidationError(firstMessage, nextFieldErrors);
      return;
    }

    if (Object.keys(editDiffState.patch).length === 0) {
      setValidationError('Update at least one dojo field before saving.', {});
      return;
    }

    setPatchSubmitting(true);
    setPatchError(null);
    setFieldErrors({});
    try {
      const updated = await service.updateDojo(
        orgId,
        dojo.id,
        editDiffState.patch,
      );
      onSaved(`Dojo "${updated.name}" updated.`);
      onClose();
    } catch (err: unknown) {
      setPatchError(formatMutationError(err));
    } finally {
      setPatchSubmitting(false);
    }
  };

  const currencySym = currencySymbol.trim() || '₹';
  const isCurrentlyInactive = Boolean(
    isEdit &&
      dojo &&
      (dojo.apiStatus === 'inactive' || dojo.status === 'Inactive'),
  );

  return (
    <FormDrawer
      open={open}
      title={isEdit ? 'Edit Dojo Branch' : 'Establish New Dojo Branch'}
      subtitle={
        isEdit
          ? `Updating ${dojo?.name ?? 'branch'} · Synchronised with DojoFLOW Android`
          : 'Creates a new dojo branch with idempotent retry protection.'
      }
      submitting={submitting}
      busy={logoUploading}
      error={activeError}
      submitLabel={isEdit ? 'Save Dojo Branch' : 'Establish Dojo Branch'}
      submitDisabled={
        !canWrite || logoUploading || (isEdit && !editDiffState.hasChanges)
      }
      footerNotice={isEdit && logoUploadedInSession ? 'Logo saved' : null}
      primaryDoneAction={
        isEdit && logoUploadedInSession && !editDiffState.hasChanges
      }
      formId="dojo-form"
      onClose={() => {
        if (!submitting && !logoUploading) onClose();
      }}
    >
      <div className="space-y-6">
        {/* Section 1: Dojo Brand Logo */}
        {isEdit && dojo ? (
          <MediaUploader
            service={service}
            orgId={orgId}
            kind="dojoLogo"
            resourceId={dojo.id}
            dojoId={dojo.id}
            currentMediaUrl={uploadedLogoUrl ?? dojo.logoUrl}
            fallbackText={dojo.name}
            label="Dojo Brand Logo"
            mediaLabel="Logo"
            disabled={!canWrite || submitting}
            refreshKey={mediaVersion}
            onUploadingChange={setLogoUploading}
            onUploaded={(item) => {
              setUploadedLogoUrl(item.mediaUrl);
              setLogoUploadedInSession(true);
              onLogoUploaded(item);
            }}
          />
        ) : (
          <div className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-2.5 text-[12px] text-[#555B6A]">
            <span className="font-semibold text-[#20232B]">Dojo Brand Logo:</span>{' '}
            You can upload a Dojo logo immediately after establishing the branch.
          </div>
        )}

        <form
          id="dojo-form"
          onSubmit={handleSubmit}
          className="space-y-6"
          noValidate
        >
          {/* Section 2: Branch Identity */}
          <fieldset className="space-y-3.5" disabled={submitting || !canWrite}>
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Branch Identity
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="dojo-name" className={LABEL_CLASS}>
                  Branch Full Name <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="dojo-name"
                  type="text"
                  maxLength={150}
                  required
                  aria-invalid={Boolean(fieldErrors.name)}
                  value={values.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="e.g. Adyar Hombu Dojo"
                  className={fieldErrors.name ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dojo-shortName" className={LABEL_CLASS}>
                  Code <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="dojo-shortName"
                  type="text"
                  maxLength={50}
                  required
                  aria-invalid={Boolean(fieldErrors.shortName)}
                  value={values.shortName}
                  onChange={(e) => updateField('shortName', e.target.value)}
                  placeholder="e.g. ADY"
                  className={`${
                    fieldErrors.shortName ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } uppercase`}
                />
                {fieldErrors.shortName && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.shortName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dojo-headInstructor" className={LABEL_CLASS}>
                  Head Instructor
                </label>
                <input
                  id="dojo-headInstructor"
                  type="text"
                  maxLength={150}
                  value={values.headInstructor}
                  onChange={(e) =>
                    updateField('headInstructor', e.target.value)
                  }
                  placeholder="e.g. Shihan Rajeshwar"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </fieldset>

          {/* Section 3: Facility & Location */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Facility &amp; Location
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="dojo-address" className={LABEL_CLASS}>
                  Facility / Building Address
                </label>
                <input
                  id="dojo-address"
                  type="text"
                  maxLength={300}
                  value={values.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="dojo-locality" className={LABEL_CLASS}>
                  Locality / Area <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="dojo-locality"
                  type="text"
                  maxLength={100}
                  required
                  aria-invalid={Boolean(fieldErrors.locality)}
                  value={values.locality}
                  onChange={(e) => updateField('locality', e.target.value)}
                  placeholder="e.g. Adyar"
                  className={
                    fieldErrors.locality ? INPUT_ERROR_CLASS : INPUT_CLASS
                  }
                />
                {fieldErrors.locality && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.locality}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dojo-postalCode" className={LABEL_CLASS}>
                  PIN Code
                </label>
                <input
                  id="dojo-postalCode"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={values.postalCode}
                  onChange={(e) => updateField('postalCode', e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="dojo-city" className={LABEL_CLASS}>
                  City
                </label>
                <input
                  id="dojo-city"
                  type="text"
                  maxLength={100}
                  value={values.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="dojo-state" className={LABEL_CLASS}>
                  State
                </label>
                <input
                  id="dojo-state"
                  type="text"
                  maxLength={100}
                  value={values.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </fieldset>

          {/* Section 4: Contact Information */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Contact Information
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="dojo-contactNumber" className={LABEL_CLASS}>
                  Contact Phone
                </label>
                <input
                  id="dojo-contactNumber"
                  type="tel"
                  maxLength={100}
                  value={values.contactNumber}
                  onChange={(e) => updateField('contactNumber', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="dojo-email" className={LABEL_CLASS}>
                  Branch Email
                </label>
                <input
                  id="dojo-email"
                  type="email"
                  maxLength={200}
                  aria-invalid={Boolean(fieldErrors.email)}
                  value={values.email}
                  onChange={(e) => updateField('email', e.target.value)}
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

          {/* Section 5: Standard Fee Structure (Monthly & Quarterly only per Android) */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Standard Fee Structure
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="dojo-monthlyFee" className={LABEL_CLASS}>
                  Monthly Fee ({currencySym})
                </label>
                <input
                  id="dojo-monthlyFee"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step="any"
                  aria-invalid={Boolean(fieldErrors.monthlyFee)}
                  value={values.monthlyFee}
                  onChange={(e) => updateField('monthlyFee', e.target.value)}
                  className={`${
                    fieldErrors.monthlyFee ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } tabular-nums`}
                />
                {fieldErrors.monthlyFee && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.monthlyFee}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dojo-quarterlyFee" className={LABEL_CLASS}>
                  Quarterly Fee ({currencySym})
                </label>
                <input
                  id="dojo-quarterlyFee"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step="any"
                  aria-invalid={Boolean(fieldErrors.quarterlyFee)}
                  value={values.quarterlyFee}
                  onChange={(e) => updateField('quarterlyFee', e.target.value)}
                  className={`${
                    fieldErrors.quarterlyFee ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } tabular-nums`}
                />
                {fieldErrors.quarterlyFee && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.quarterlyFee}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Section 6: Branch Status (Display-only per Android) */}
          <div className="border-t border-[#EFECE6] pt-5">
            <p className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Branch Status
            </p>
            <div className="mt-2.5 flex items-center justify-between rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-2.5 text-[12.5px]">
              <span className="font-semibold text-[#555B6A]">Current Status</span>
              <span
                className={`font-bold ${
                  isCurrentlyInactive ? 'text-[#7B8190]' : 'text-[#1F7A4D]'
                }`}
              >
                {isCurrentlyInactive ? 'INACTIVE (Archived)' : 'ACTIVE'}
              </span>
            </div>
            {isEdit && (
              <p className="mt-1.5 text-[11.5px] text-[#7B8190]">
                Status is display-only here. Use Archive or Reactivate from the
                Dojos list to change branch status.
              </p>
            )}
          </div>
        </form>
      </div>
    </FormDrawer>
  );
};
