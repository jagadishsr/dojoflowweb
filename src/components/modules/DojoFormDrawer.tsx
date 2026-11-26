import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMutationError,
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  CreateDojoRequest,
  DojoStatus,
  UpdateDojoRequest,
} from '../../types/api';
import { Dojo } from '../../types/viewModels';
import {
  resolveCreateFeeTier,
  resolveEditFeeTier,
  validateOptionalEmail,
} from '../../utils/validation';
import { FormDrawer } from '../ui/FormDrawer';
import { MediaUploader } from '../ui/MediaUploader';

interface DojoFormValues {
  name: string;
  shortName: string;
  address: string;
  locality: string;
  city: string;
  cityCode: string;
  state: string;
  country: string;
  postalCode: string;
  contactNumber: string;
  email: string;
  openingDate: string;
  status: DojoStatus;
  monthlyFee: string;
  quarterlyFee: string;
  halfYearlyFee: string;
  annuallyFee: string;
}

function buildInitialDojoValues(dojo: Dojo | null): DojoFormValues {
  if (!dojo) {
    return {
      name: '',
      shortName: '',
      address: '',
      locality: '',
      city: 'Chennai',
      cityCode: '',
      state: 'Tamil Nadu',
      country: 'India',
      postalCode: '',
      contactNumber: '',
      email: '',
      openingDate: '',
      status: 'active',
      monthlyFee: '500',
      quarterlyFee: '1400',
      halfYearlyFee: '2700',
      annuallyFee: '5000',
    };
  }

  return {
    name: dojo.name ?? '',
    shortName: dojo.shortName ?? '',
    address: dojo.address ?? '',
    locality: dojo.locality ?? '',
    city: dojo.city ?? '',
    cityCode: dojo.cityCode ?? '',
    state: dojo.state ?? '',
    country: dojo.country ?? '',
    postalCode: dojo.postalCode ?? '',
    contactNumber: dojo.contactNumber ?? '',
    email: dojo.email ?? '',
    openingDate: dojo.openingDate ?? '',
    status: dojo.apiStatus ?? (dojo.status === 'Inactive' ? 'inactive' : 'active'),
    monthlyFee: dojo.monthlyFee !== undefined ? String(dojo.monthlyFee) : '',
    quarterlyFee:
      dojo.quarterlyFee !== undefined ? String(dojo.quarterlyFee) : '',
    halfYearlyFee:
      dojo.halfYearlyFee !== undefined ? String(dojo.halfYearlyFee) : '',
    annuallyFee: dojo.annuallyFee !== undefined ? String(dojo.annuallyFee) : '',
  };
}

type DojoFieldErrors = Partial<
  Record<
    | 'name'
    | 'email'
    | 'monthlyFee'
    | 'quarterlyFee'
    | 'halfYearlyFee'
    | 'annuallyFee',
    string
  >
>;

interface DojoFeeBaseline {
  monthlyFee?: number;
  quarterlyFee?: number;
  halfYearlyFee?: number;
  annuallyFee?: number;
}

const DOJO_STRING_KEYS: ReadonlyArray<
  keyof Pick<
    UpdateDojoRequest,
    | 'name'
    | 'shortName'
    | 'address'
    | 'locality'
    | 'city'
    | 'cityCode'
    | 'state'
    | 'country'
    | 'postalCode'
    | 'contactNumber'
    | 'email'
    | 'openingDate'
  >
> = [
  'name',
  'shortName',
  'address',
  'locality',
  'city',
  'cityCode',
  'state',
  'country',
  'postalCode',
  'contactNumber',
  'email',
  'openingDate',
];

function buildFeeBaseline(dojo: Dojo | null): DojoFeeBaseline {
  if (!dojo) return {};
  return {
    monthlyFee: dojo.monthlyFee,
    quarterlyFee: dojo.quarterlyFee,
    halfYearlyFee: dojo.halfYearlyFee,
    annuallyFee: dojo.annuallyFee,
  };
}

interface DojoFormDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  dojo: Dojo | null;
  service: DojoFlowDataService;
  orgId: string;
  currencySymbol: string;
  mediaVersion: number;
  onClose: () => void;
  onSaved: (message: string) => void;
  onLogoUploaded: () => void;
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
  const [values, setValues] = useState<DojoFormValues>(() =>
    buildInitialDojoValues(isEdit ? dojo : null),
  );
  const [fieldErrors, setFieldErrors] = useState<DojoFieldErrors>({});
  const [patchSubmitting, setPatchSubmitting] = useState(false);
  const [patchError, setPatchError] = useState<MutationErrorState | null>(null);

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
      setValues(freshBaseline);
      setFieldErrors({});
      setPatchError(null);
      setPatchSubmitting(false);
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
    for (const key of DOJO_STRING_KEYS) {
      const nextVal = values[key].trim();
      const prevVal = baselineValues[key].trim();
      if (nextVal !== prevVal) {
        patch[key] = nextVal;
      }
    }
    if (values.status !== baselineValues.status) {
      patch.status = values.status;
    }

    const monthly = resolveEditFeeTier(
      values.monthlyFee,
      feeBaseline.monthlyFee,
      'Monthly fee',
    );
    if (monthly.changed) patch.monthlyFee = monthly.value;

    const quarterly = resolveEditFeeTier(
      values.quarterlyFee,
      feeBaseline.quarterlyFee,
      'Quarterly fee',
    );
    if (quarterly.changed) patch.quarterlyFee = quarterly.value;

    const halfYearly = resolveEditFeeTier(
      values.halfYearlyFee,
      feeBaseline.halfYearlyFee,
      'Half-yearly fee',
    );
    if (halfYearly.changed) patch.halfYearlyFee = halfYearly.value;

    const annually = resolveEditFeeTier(
      values.annuallyFee,
      feeBaseline.annuallyFee,
      'Annual fee',
    );
    if (annually.changed) patch.annuallyFee = annually.value;

    const hasFeeValidationError = Boolean(
      monthly.error || quarterly.error || halfYearly.error || annually.error,
    );

    return {
      patch,
      hasChanges: Object.keys(patch).length > 0 || hasFeeValidationError,
    };
  }, [isEdit, values, baselineValues, feeBaseline]);

  const updateField = <K extends keyof DojoFormValues>(
    key: K,
    value: DojoFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (patchError) setPatchError(null);
    if (createSubmit.error) createSubmit.clearError();
    if (
      key === 'name' ||
      key === 'email' ||
      key === 'monthlyFee' ||
      key === 'quarterlyFee' ||
      key === 'halfYearlyFee' ||
      key === 'annuallyFee'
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
    if (!trimmedName) {
      nextFieldErrors.name = 'Dojo name is required.';
    }

    const emailError = validateOptionalEmail(values.email, 'Branch email');
    if (emailError) {
      nextFieldErrors.email = emailError;
    }

    if (!isEdit) {
      const monthly = resolveCreateFeeTier(values.monthlyFee, 'Monthly fee');
      if (monthly.error) nextFieldErrors.monthlyFee = monthly.error;
      const quarterly = resolveCreateFeeTier(
        values.quarterlyFee,
        'Quarterly fee',
      );
      if (quarterly.error) nextFieldErrors.quarterlyFee = quarterly.error;
      const halfYearly = resolveCreateFeeTier(
        values.halfYearlyFee,
        'Half-yearly fee',
      );
      if (halfYearly.error) nextFieldErrors.halfYearlyFee = halfYearly.error;
      const annually = resolveCreateFeeTier(values.annuallyFee, 'Annual fee');
      if (annually.error) nextFieldErrors.annuallyFee = annually.error;

      if (Object.keys(nextFieldErrors).length > 0) {
        const firstMessage =
          nextFieldErrors.name ??
          nextFieldErrors.email ??
          nextFieldErrors.monthlyFee ??
          nextFieldErrors.quarterlyFee ??
          nextFieldErrors.halfYearlyFee ??
          nextFieldErrors.annuallyFee ??
          'Please correct the highlighted fields.';
        setValidationError(firstMessage, nextFieldErrors);
        return;
      }

      if (!service.createDojo) return;
      setFieldErrors({});
      const createPayload: CreateDojoRequest = {
        name: trimmedName,
        status: values.status,
      };
      for (const field of DOJO_STRING_KEYS) {
        if (field === 'name') continue;
        const trimmed = values[field].trim();
        if (trimmed) {
          createPayload[field] = trimmed;
        }
      }
      if (monthly.value !== undefined) createPayload.monthlyFee = monthly.value;
      if (quarterly.value !== undefined)
        createPayload.quarterlyFee = quarterly.value;
      if (halfYearly.value !== undefined)
        createPayload.halfYearlyFee = halfYearly.value;
      if (annually.value !== undefined)
        createPayload.annuallyFee = annually.value;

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

    // Edit mode validation & PATCH diff
    if (!service.updateDojo || !dojo) return;
    const monthly = resolveEditFeeTier(
      values.monthlyFee,
      feeBaseline.monthlyFee,
      'Monthly fee',
    );
    if (monthly.error) nextFieldErrors.monthlyFee = monthly.error;
    const quarterly = resolveEditFeeTier(
      values.quarterlyFee,
      feeBaseline.quarterlyFee,
      'Quarterly fee',
    );
    if (quarterly.error) nextFieldErrors.quarterlyFee = quarterly.error;
    const halfYearly = resolveEditFeeTier(
      values.halfYearlyFee,
      feeBaseline.halfYearlyFee,
      'Half-yearly fee',
    );
    if (halfYearly.error) nextFieldErrors.halfYearlyFee = halfYearly.error;
    const annually = resolveEditFeeTier(
      values.annuallyFee,
      feeBaseline.annuallyFee,
      'Annual fee',
    );
    if (annually.error) nextFieldErrors.annuallyFee = annually.error;

    if (Object.keys(nextFieldErrors).length > 0) {
      const firstMessage =
        nextFieldErrors.name ??
        nextFieldErrors.email ??
        nextFieldErrors.monthlyFee ??
        nextFieldErrors.quarterlyFee ??
        nextFieldErrors.halfYearlyFee ??
        nextFieldErrors.annuallyFee ??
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

  return (
    <FormDrawer
      open={open}
      title={isEdit ? `Edit Dojo — ${dojo?.name}` : 'Add New Dojo'}
      subtitle={
        isEdit
          ? 'Update branch profile, fee tiers, status, or emblem.'
          : 'Creates a new dojo branch with idempotent retry protection.'
      }
      submitting={submitting}
      error={activeError}
      submitLabel={isEdit ? 'Save Dojo Changes' : 'Create Dojo'}
      submitDisabled={!canWrite || (isEdit && !editDiffState.hasChanges)}
      formId="dojo-form"
      onClose={onClose}
    >
      <div className="space-y-6">
        {isEdit && dojo ? (
          <MediaUploader
            service={service}
            orgId={orgId}
            kind="dojoLogo"
            resourceId={dojo.id}
            dojoId={dojo.id}
            currentMediaUrl={dojo.logoUrl}
            fallbackText={dojo.name}
            label="Dojo Branch Logo"
            disabled={!canWrite || submitting}
            refreshKey={mediaVersion}
            onUploaded={() => onLogoUploaded()}
          />
        ) : (
          <div className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-2.5 text-[12px] text-[#555B6A]">
            You can upload a Dojo logo immediately after creating the branch.
          </div>
        )}

        <form
          id="dojo-form"
          onSubmit={handleSubmit}
          className="space-y-6"
          noValidate
        >
          {/* Section 1: Dojo Identity */}
          <fieldset className="space-y-3.5" disabled={submitting || !canWrite}>
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Branch Identity
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="dojo-name" className={LABEL_CLASS}>
                  Dojo Name <span className="text-[#C9212B]">*</span>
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
                  Short Name
                </label>
                <input
                  id="dojo-shortName"
                  type="text"
                  maxLength={50}
                  value={values.shortName}
                  onChange={(e) => updateField('shortName', e.target.value)}
                  placeholder="e.g. ADY"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="dojo-cityCode" className={LABEL_CLASS}>
                  City Code
                </label>
                <input
                  id="dojo-cityCode"
                  type="text"
                  maxLength={30}
                  value={values.cityCode}
                  onChange={(e) => updateField('cityCode', e.target.value)}
                  placeholder="e.g. MAA"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="dojo-openingDate" className={LABEL_CLASS}>
                  Opening Date
                </label>
                <input
                  id="dojo-openingDate"
                  type="text"
                  maxLength={100}
                  value={values.openingDate}
                  onChange={(e) => updateField('openingDate', e.target.value)}
                  placeholder="e.g. 2024-06-01"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="dojo-status" className={LABEL_CLASS}>
                  Operating Status
                </label>
                <select
                  id="dojo-status"
                  value={values.status}
                  onChange={(e) =>
                    updateField('status', e.target.value as DojoStatus)
                  }
                  className={INPUT_CLASS}
                >
                  <option value="active">Active (Operating)</option>
                  <option value="inactive">Inactive (Archived)</option>
                </select>
              </div>
            </div>
          </fieldset>

          {/* Section 2: Location & Contact */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Location &amp; Contact
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="dojo-address" className={LABEL_CLASS}>
                  Street Address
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
                  Locality / Neighbourhood
                </label>
                <input
                  id="dojo-locality"
                  type="text"
                  maxLength={100}
                  value={values.locality}
                  onChange={(e) => updateField('locality', e.target.value)}
                  placeholder="e.g. Adyar"
                  className={INPUT_CLASS}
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

              <div>
                <label htmlFor="dojo-country" className={LABEL_CLASS}>
                  Country
                </label>
                <input
                  id="dojo-country"
                  type="text"
                  maxLength={100}
                  value={values.country}
                  onChange={(e) => updateField('country', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="dojo-postalCode" className={LABEL_CLASS}>
                  Postal / PIN Code
                </label>
                <input
                  id="dojo-postalCode"
                  type="text"
                  maxLength={30}
                  value={values.postalCode}
                  onChange={(e) => updateField('postalCode', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="dojo-contactNumber" className={LABEL_CLASS}>
                  Contact Number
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

              <div className="sm:col-span-2">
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
                  placeholder="e.g. adyar@dojo.org"
                  className={fieldErrors.email ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.email}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Section 3: Fee Tiers */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Tuition Fee Plans ({currencySymbol.trim() || '₹'})
            </legend>
            <p className="text-[12px] text-[#7B8190]">
              Standard branch fee tiers used across web and mobile. Leave blank
              or enter 0 to set a tier to {currencySymbol.trim() || '₹'}0.
            </p>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="dojo-monthlyFee" className={LABEL_CLASS}>
                  Monthly Fee ({currencySymbol.trim() || '₹'})
                </label>
                <input
                  id="dojo-monthlyFee"
                  type="number"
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
                  Quarterly Fee ({currencySymbol.trim() || '₹'})
                </label>
                <input
                  id="dojo-quarterlyFee"
                  type="number"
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

              <div>
                <label htmlFor="dojo-halfYearlyFee" className={LABEL_CLASS}>
                  Half-Yearly Fee ({currencySymbol.trim() || '₹'})
                </label>
                <input
                  id="dojo-halfYearlyFee"
                  type="number"
                  min={0}
                  step="any"
                  aria-invalid={Boolean(fieldErrors.halfYearlyFee)}
                  value={values.halfYearlyFee}
                  onChange={(e) => updateField('halfYearlyFee', e.target.value)}
                  className={`${
                    fieldErrors.halfYearlyFee ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } tabular-nums`}
                />
                {fieldErrors.halfYearlyFee && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.halfYearlyFee}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dojo-annuallyFee" className={LABEL_CLASS}>
                  Annual Fee ({currencySymbol.trim() || '₹'})
                </label>
                <input
                  id="dojo-annuallyFee"
                  type="number"
                  min={0}
                  step="any"
                  aria-invalid={Boolean(fieldErrors.annuallyFee)}
                  value={values.annuallyFee}
                  onChange={(e) => updateField('annuallyFee', e.target.value)}
                  className={`${
                    fieldErrors.annuallyFee ? INPUT_ERROR_CLASS : INPUT_CLASS
                  } tabular-nums`}
                />
                {fieldErrors.annuallyFee && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.annuallyFee}
                  </p>
                )}
              </div>
            </div>
          </fieldset>
        </form>
      </div>
    </FormDrawer>
  );
};
