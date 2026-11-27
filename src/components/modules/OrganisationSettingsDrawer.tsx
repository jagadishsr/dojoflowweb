import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMutationError,
  MutationErrorState,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import { MediaUploadItem, UpdateOrganizationRequest } from '../../types/api';
import { Organisation } from '../../types/viewModels';
import {
  BACKEND_MAX_LENGTHS,
  BACKEND_SUPPORTED_CURRENCIES,
  isBackendSupportedCurrency,
  ORG_EDIT_CURRENCIES,
  validateMaxLength,
  validateOptionalAndroidWebsite,
  validateOptionalEmail,
  validateOrganisationCurrencyChange,
} from '../../utils/validation';
import { FormDrawer } from '../ui/FormDrawer';
import { MediaUploader } from '../ui/MediaUploader';

/**
 * Edit Organisation Dialog — Exact Android Parity (Section 1.2, 16 controls).
 *
 * Sections & exact UI order:
 * 1. Organisation Logo (MediaUploader)
 * 2. Academy Identity & Leadership (7 controls)
 * 3. Location & Contact Details (7 controls)
 * 4. Operational Currency (7 chips including AUD, GBP before EUR)
 *
 * Preserves `language`, `announcementGreeting`, `announcementClosing`,
 * `defaultUniform`, and `defaultItemsToBring` untouched via diff-only PATCH.
 */

const ORG_EDIT_VISIBLE_KEYS = [
  'name',
  'shortName',
  'martialArtStyle',
  'topSenseiName',
  'affiliation',
  'dateOfEstablishment',
  'description',
  'address',
  'city',
  'state',
  'country',
  'contactPhone',
  'contactEmail',
  'website',
  'currency',
] as const;

type OrgEditVisibleKey = (typeof ORG_EDIT_VISIBLE_KEYS)[number];
type OrgFormValues = Record<OrgEditVisibleKey, string>;
type OrgFieldErrors = Partial<
  Record<'name' | 'description' | 'contactEmail' | 'website' | 'currency', string>
>;

function buildInitialOrgValues(org: Organisation): OrgFormValues {
  const raw = org.rawProfile;
  return {
    name: raw?.name ?? (org.name || ''),
    shortName: raw?.shortName ?? '',
    martialArtStyle: raw?.martialArtStyle ?? '',
    topSenseiName: raw?.topSenseiName ?? org.topSenseiName ?? '',
    affiliation: raw?.affiliation ?? org.affiliation ?? '',
    dateOfEstablishment: raw?.dateOfEstablishment ?? '',
    description: raw?.description ?? '',
    address: raw?.address ?? '',
    city: raw?.city ?? '',
    state: raw?.state ?? '',
    country: raw?.country ?? '',
    contactPhone: raw?.contactPhone ?? org.contactPhone ?? '',
    contactEmail: raw?.contactEmail ?? org.contactEmail ?? '',
    website: raw?.website ?? org.website ?? '',
    currency: (raw?.currency ?? org.currencyCode ?? 'INR').toString().trim() || 'INR',
  };
}

interface OrganisationSettingsDrawerProps {
  open: boolean;
  service: DojoFlowDataService;
  orgId: string;
  organisation: Organisation;
  mediaVersion: number;
  onClose: () => void;
  onSaved: (message: string) => void;
  onLogoUploaded: (item?: MediaUploadItem) => void;
}

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const INPUT_ERROR_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#C9212B] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#971923] focus:outline-none disabled:bg-[#F7F6F3]';
const TEXTAREA_CLASS =
  'mt-1 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const TEXTAREA_ERROR_CLASS =
  'mt-1 w-full rounded-lg border border-[#C9212B] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#971923] focus:outline-none disabled:bg-[#F7F6F3]';
const LABEL_CLASS = 'block text-[12px] font-semibold text-[#555B6A]';

export const OrganisationSettingsDrawer: React.FC<
  OrganisationSettingsDrawerProps
> = ({
  open,
  service,
  orgId,
  organisation,
  mediaVersion,
  onClose,
  onSaved,
  onLogoUploaded,
}) => {
  const wasOpenRef = useRef<boolean>(false);
  const loadedOrgIdRef = useRef<string>(orgId);

  const [baselineValues, setBaselineValues] = useState<OrgFormValues>(() =>
    buildInitialOrgValues(organisation),
  );
  const [values, setValues] = useState<OrgFormValues>(() =>
    buildInitialOrgValues(organisation),
  );
  const [fieldErrors, setFieldErrors] = useState<OrgFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<MutationErrorState | null>(null);
  const [logoUploadedInSession, setLogoUploadedInSession] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [uploadedLogoUrl, setUploadedLogoUrl] = useState<string | undefined>(
    undefined,
  );

  // Initialize form state ONLY when opening the drawer or switching to a
  // different organisation — never overwrite unsaved edits when a logo upload
  // refreshes the `organisation` prop while the drawer remains open.
  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    const switchedOrgWhileOpen = open && loadedOrgIdRef.current !== orgId;

    if (justOpened || switchedOrgWhileOpen) {
      const freshBaseline = buildInitialOrgValues(organisation);
      setBaselineValues(freshBaseline);
      setValues(freshBaseline);
      setFieldErrors({});
      setError(null);
      setSubmitting(false);
      setLogoUploadedInSession(false);
      setLogoUploading(false);
      setUploadedLogoUrl(undefined);
      loadedOrgIdRef.current = orgId;
    }

    wasOpenRef.current = open;
  }, [open, orgId, organisation]);

  const diffPayload = useMemo<UpdateOrganizationRequest>(() => {
    const patch: UpdateOrganizationRequest = {};
    for (const key of ORG_EDIT_VISIBLE_KEYS) {
      const currentVal = values[key].trim();
      const baselineVal = (baselineValues[key] ?? '').trim();
      if (currentVal !== baselineVal) {
        patch[key] = currentVal;
      }
    }
    return patch;
  }, [values, baselineValues]);

  const currencyChips = useMemo(() => {
    const current = values.currency.trim();
    const list = [...ORG_EDIT_CURRENCIES];
    if (current && !list.some((c) => c.code === current)) {
      list.unshift({ code: current, label: current });
    }
    return list;
  }, [values.currency]);

  const hasChanges = Object.keys(diffPayload).length > 0;
  const canWrite = service.mode === 'api' && Boolean(service.updateOrganisation);

  const updateField = (key: OrgEditVisibleKey, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
    if (
      key === 'name' ||
      key === 'description' ||
      key === 'contactEmail' ||
      key === 'website' ||
      key === 'currency'
    ) {
      setFieldErrors((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite || !service.updateOrganisation || submitting) return;

    const nextFieldErrors: OrgFieldErrors = {};
    if (values.name.trim().length === 0) {
      nextFieldErrors.name = 'Organisation / Academy Name is required.';
    }

    const descriptionError = validateMaxLength(
      values.description,
      BACKEND_MAX_LENGTHS.organisationDescription,
      'Organisation Description',
    );
    if (descriptionError) {
      nextFieldErrors.description = descriptionError;
    }

    const emailError = validateOptionalEmail(values.contactEmail, 'Email');
    if (emailError) {
      nextFieldErrors.contactEmail = emailError;
    }

    const websiteError = validateOptionalAndroidWebsite(
      values.website,
      'Website',
    );
    if (websiteError) {
      nextFieldErrors.website = websiteError;
    }

    const currencyError = validateOrganisationCurrencyChange(
      values.currency,
      baselineValues.currency,
    );
    if (currencyError) {
      nextFieldErrors.currency = currencyError;
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      const firstError =
        nextFieldErrors.name ??
        nextFieldErrors.description ??
        nextFieldErrors.contactEmail ??
        nextFieldErrors.website ??
        nextFieldErrors.currency ??
        'Please correct the highlighted fields before saving.';
      setError({
        code: 'VALIDATION_ERROR',
        message: firstError,
      });
      return;
    }

    if (!hasChanges) {
      setError({
        code: 'VALIDATION_ERROR',
        message: 'Update at least one field before saving.',
      });
      return;
    }

    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      await service.updateOrganisation(orgId, diffPayload);
      onSaved('Organisation profile updated.');
      onClose();
    } catch (err: unknown) {
      setError(formatMutationError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDrawer
      open={open}
      title="Edit Organisation"
      subtitle="Updates synchronise directly with DojoFLOW Android and web records."
      submitting={submitting}
      busy={logoUploading}
      error={error}
      submitLabel="Save Organisation"
      submitDisabled={!canWrite || logoUploading || !hasChanges}
      footerNotice={logoUploadedInSession ? 'Logo saved' : null}
      primaryDoneAction={logoUploadedInSession && !hasChanges}
      formId="org-settings-form"
      onClose={() => {
        if (!submitting && !logoUploading) onClose();
      }}
    >
      <div className="space-y-6">
        {/* Control 1: Organisation Logo */}
        <MediaUploader
          service={service}
          orgId={orgId}
          kind="organizationLogo"
          resourceId={orgId}
          currentMediaUrl={uploadedLogoUrl ?? organisation.logoUrl}
          fallbackText={organisation.shortName || organisation.name}
          label="Organisation Logo"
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

        <form
          id="org-settings-form"
          onSubmit={handleSubmit}
          className="space-y-6"
          noValidate
        >
          {/* Section 1: Academy Identity & Leadership */}
          <fieldset className="space-y-3.5" disabled={submitting || !canWrite}>
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Academy Identity &amp; Leadership
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="org-name" className={LABEL_CLASS}>
                  Organisation / Academy Name{' '}
                  <span className="text-[#C9212B]">*</span>
                </label>
                <input
                  id="org-name"
                  type="text"
                  maxLength={150}
                  required
                  aria-invalid={Boolean(fieldErrors.name)}
                  value={values.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className={fieldErrors.name ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="org-shortName" className={LABEL_CLASS}>
                  Short Code
                </label>
                <input
                  id="org-shortName"
                  type="text"
                  maxLength={50}
                  value={values.shortName}
                  onChange={(e) => updateField('shortName', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-style" className={LABEL_CLASS}>
                  Martial Art Style
                </label>
                <input
                  id="org-style"
                  type="text"
                  maxLength={150}
                  value={values.martialArtStyle}
                  onChange={(e) =>
                    updateField('martialArtStyle', e.target.value)
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-topSensei" className={LABEL_CLASS}>
                  Head Shihan / Master Name
                </label>
                <input
                  id="org-topSensei"
                  type="text"
                  maxLength={150}
                  value={values.topSenseiName}
                  onChange={(e) => updateField('topSenseiName', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-affiliation" className={LABEL_CLASS}>
                  Affiliation
                </label>
                <input
                  id="org-affiliation"
                  type="text"
                  maxLength={150}
                  value={values.affiliation}
                  onChange={(e) => updateField('affiliation', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-established" className={LABEL_CLASS}>
                  Est. Year
                </label>
                <input
                  id="org-established"
                  type="text"
                  maxLength={100}
                  value={values.dateOfEstablishment}
                  onChange={(e) =>
                    updateField('dateOfEstablishment', e.target.value)
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="org-description" className={LABEL_CLASS}>
                    Organisation Description
                  </label>
                  <span
                    className={`text-[11px] tabular-nums ${
                      values.description.trim().length >
                      BACKEND_MAX_LENGTHS.organisationDescription
                        ? 'font-semibold text-[#C9212B]'
                        : 'text-[#7B8190]'
                    }`}
                  >
                    {values.description.trim().length}/
                    {BACKEND_MAX_LENGTHS.organisationDescription}
                  </span>
                </div>
                <textarea
                  id="org-description"
                  rows={3}
                  maxLength={BACKEND_MAX_LENGTHS.organisationDescription}
                  aria-invalid={Boolean(fieldErrors.description)}
                  value={values.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  className={
                    fieldErrors.description
                      ? TEXTAREA_ERROR_CLASS
                      : TEXTAREA_CLASS
                  }
                />
                {fieldErrors.description && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.description}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Section 2: Location & Contact Details */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Location &amp; Contact Details
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="org-address" className={LABEL_CLASS}>
                  Street Address
                </label>
                <textarea
                  id="org-address"
                  rows={2}
                  maxLength={300}
                  value={values.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-city" className={LABEL_CLASS}>
                  City
                </label>
                <input
                  id="org-city"
                  type="text"
                  maxLength={100}
                  value={values.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-state" className={LABEL_CLASS}>
                  State
                </label>
                <input
                  id="org-state"
                  type="text"
                  maxLength={100}
                  value={values.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-country" className={LABEL_CLASS}>
                  Country
                </label>
                <input
                  id="org-country"
                  type="text"
                  maxLength={100}
                  value={values.country}
                  onChange={(e) => updateField('country', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-phone" className={LABEL_CLASS}>
                  Phone Number
                </label>
                <input
                  id="org-phone"
                  type="tel"
                  maxLength={100}
                  value={values.contactPhone}
                  onChange={(e) => updateField('contactPhone', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-email" className={LABEL_CLASS}>
                  Email
                </label>
                <input
                  id="org-email"
                  type="email"
                  maxLength={200}
                  aria-invalid={Boolean(fieldErrors.contactEmail)}
                  value={values.contactEmail}
                  onChange={(e) => updateField('contactEmail', e.target.value)}
                  className={
                    fieldErrors.contactEmail ? INPUT_ERROR_CLASS : INPUT_CLASS
                  }
                />
                {fieldErrors.contactEmail && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.contactEmail}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="org-website" className={LABEL_CLASS}>
                  Website
                </label>
                <input
                  id="org-website"
                  type="text"
                  maxLength={300}
                  aria-invalid={Boolean(fieldErrors.website)}
                  value={values.website}
                  onChange={(e) => updateField('website', e.target.value)}
                  placeholder="https://youracademy.org"
                  className={
                    fieldErrors.website ? INPUT_ERROR_CLASS : INPUT_CLASS
                  }
                />
                {fieldErrors.website && (
                  <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                    {fieldErrors.website}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Section 3: Operational Currency (Android chips; unsupported backend currencies disabled) */}
          <fieldset
            className="space-y-3 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Operational Currency
            </legend>

            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Operational Currency">
              {currencyChips.map((item) => {
                const selected = values.currency.trim() === item.code;
                const supportedByApi = isBackendSupportedCurrency(item.code);
                const isExistingLegacyUnsupported =
                  !supportedByApi && baselineValues.currency.trim() === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!supportedByApi && !isExistingLegacyUnsupported}
                    title={
                      supportedByApi
                        ? undefined
                        : `${item.code} is not currently supported by the Web Management API currency enum (${BACKEND_SUPPORTED_CURRENCIES.join(', ')}).`
                    }
                    onClick={() => {
                      if (!supportedByApi && !isExistingLegacyUnsupported) return;
                      updateField('currency', item.code);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      selected
                        ? 'border-[#C9212B] bg-[#FDF2F3] text-[#971923] cursor-pointer'
                        : supportedByApi
                          ? 'border-[#E7E5E0] bg-[#FFFFFF] text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B] cursor-pointer'
                          : 'border-[#EFECE6] bg-[#F7F6F3] text-[#9CA2B0]'
                    }`}
                  >
                    {item.label}
                    {!supportedByApi ? ' (API pending)' : ''}
                  </button>
                );
              })}
            </div>
            <p className="text-[11.5px] leading-relaxed text-[#7B8190]">
              AUD is shown on Android but is not yet included in the Management
              API currency enum ({BACKEND_SUPPORTED_CURRENCIES.join(', ')}).
              Selecting AUD is disabled on Web pending backend schema support.
            </p>
            {fieldErrors.currency && (
              <p className="text-[11.5px] font-medium text-[#C9212B]">
                {fieldErrors.currency}
              </p>
            )}
          </fieldset>
        </form>
      </div>
    </FormDrawer>
  );
};
