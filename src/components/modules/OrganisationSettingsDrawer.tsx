import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMutationError,
  MutationErrorState,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import { Currency, UpdateOrganizationRequest } from '../../types/api';
import { Organisation } from '../../types/viewModels';
import {
  validateOptionalEmail,
  validateOptionalHttpUrl,
} from '../../utils/validation';
import { FormDrawer } from '../ui/FormDrawer';
import { MediaUploader } from '../ui/MediaUploader';

const SUPPORTED_CURRENCIES: Currency[] = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'SGD',
  'JPY',
];

const ORG_ALLOWLIST_KEYS: ReadonlyArray<keyof UpdateOrganizationRequest> = [
  'name',
  'shortName',
  'martialArtStyle',
  'country',
  'language',
  'contactEmail',
  'contactPhone',
  'topSenseiName',
  'address',
  'city',
  'state',
  'website',
  'description',
  'dateOfEstablishment',
  'affiliation',
  'announcementGreeting',
  'announcementClosing',
  'defaultUniform',
  'defaultItemsToBring',
  'currency',
];

type OrgFormValues = Record<keyof UpdateOrganizationRequest, string>;
type OrgFieldErrors = Partial<Record<'name' | 'contactEmail' | 'website', string>>;

function buildInitialOrgValues(org: Organisation): OrgFormValues {
  const raw = org.rawProfile;
  return {
    name: raw?.name ?? (org.name || ''),
    shortName: raw?.shortName ?? '',
    martialArtStyle: raw?.martialArtStyle ?? '',
    country: raw?.country ?? '',
    language: raw?.language ?? '',
    contactEmail: raw?.contactEmail ?? org.contactEmail ?? '',
    contactPhone: raw?.contactPhone ?? org.contactPhone ?? '',
    topSenseiName: raw?.topSenseiName ?? org.topSenseiName ?? '',
    address: raw?.address ?? '',
    city: raw?.city ?? '',
    state: raw?.state ?? '',
    website: raw?.website ?? org.website ?? '',
    description: raw?.description ?? '',
    dateOfEstablishment: raw?.dateOfEstablishment ?? '',
    affiliation: raw?.affiliation ?? org.affiliation ?? '',
    announcementGreeting: raw?.announcementGreeting ?? '',
    announcementClosing: raw?.announcementClosing ?? '',
    defaultUniform: raw?.defaultUniform ?? '',
    defaultItemsToBring: raw?.defaultItemsToBring ?? '',
    currency: (raw?.currency ?? org.currencyCode ?? 'INR').toString(),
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
  onLogoUploaded: () => void;
}

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const INPUT_ERROR_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#C9212B] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#971923] focus:outline-none disabled:bg-[#F7F6F3]';
const TEXTAREA_CLASS =
  'mt-1 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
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
      loadedOrgIdRef.current = orgId;
    }

    wasOpenRef.current = open;
  }, [open, orgId, organisation]);

  const diffPayload = useMemo<UpdateOrganizationRequest>(() => {
    const patch: UpdateOrganizationRequest = {};
    for (const key of ORG_ALLOWLIST_KEYS) {
      const currentVal = values[key].trim();
      const baselineVal = (baselineValues[key] ?? '').trim();
      if (currentVal !== baselineVal) {
        patch[key] = currentVal;
      }
    }
    return patch;
  }, [values, baselineValues]);

  const currencyOptions = useMemo<string[]>(() => {
    const current = values.currency.trim();
    if (
      current &&
      !SUPPORTED_CURRENCIES.includes(current as Currency)
    ) {
      return [current, ...SUPPORTED_CURRENCIES];
    }
    return [...SUPPORTED_CURRENCIES];
  }, [values.currency]);

  const hasChanges = Object.keys(diffPayload).length > 0;
  const canWrite = service.mode === 'api' && Boolean(service.updateOrganisation);

  const updateField = (key: keyof UpdateOrganizationRequest, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
    if (key === 'name' || key === 'contactEmail' || key === 'website') {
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
      nextFieldErrors.name = 'Organisation name is required.';
    }

    const emailError = validateOptionalEmail(
      values.contactEmail,
      'Contact email',
    );
    if (emailError) {
      nextFieldErrors.contactEmail = emailError;
    }

    const websiteError = validateOptionalHttpUrl(values.website, 'Website');
    if (websiteError) {
      nextFieldErrors.website = websiteError;
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      const firstError =
        nextFieldErrors.name ??
        nextFieldErrors.contactEmail ??
        nextFieldErrors.website ??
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
      title="Edit Organisation Profile"
      subtitle="Updates synchronise directly with DojoFLOW mobile and web records."
      submitting={submitting}
      error={error}
      submitLabel="Save Organisation Profile"
      submitDisabled={!canWrite || !hasChanges}
      formId="org-settings-form"
      onClose={onClose}
    >
      <div className="space-y-6">
        {/* Organisation Logo Upload */}
        <MediaUploader
          service={service}
          orgId={orgId}
          kind="organizationLogo"
          resourceId={orgId}
          currentMediaUrl={organisation.logoUrl}
          fallbackText={organisation.shortName || organisation.name}
          label="Organisation Emblem / Logo"
          disabled={!canWrite || submitting}
          refreshKey={mediaVersion}
          onUploaded={() => onLogoUploaded()}
        />

        <form
          id="org-settings-form"
          onSubmit={handleSubmit}
          className="space-y-6"
          noValidate
        >
          {/* Section 1: Identity & Lineage */}
          <fieldset className="space-y-3.5" disabled={submitting || !canWrite}>
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Identity &amp; Lineage
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="org-name" className={LABEL_CLASS}>
                  Organisation Name <span className="text-[#C9212B]">*</span>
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
                  Short Name / Code
                </label>
                <input
                  id="org-shortName"
                  type="text"
                  maxLength={50}
                  value={values.shortName}
                  onChange={(e) => updateField('shortName', e.target.value)}
                  placeholder="e.g. ISKF-TN"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-style" className={LABEL_CLASS}>
                  Martial Arts Style
                </label>
                <input
                  id="org-style"
                  type="text"
                  maxLength={150}
                  value={values.martialArtStyle}
                  onChange={(e) =>
                    updateField('martialArtStyle', e.target.value)
                  }
                  placeholder="e.g. Shotokan Karate"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="org-topSensei" className={LABEL_CLASS}>
                  Top Sensei / Chief Instructor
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
                <label htmlFor="org-established" className={LABEL_CLASS}>
                  Date of Establishment
                </label>
                <input
                  id="org-established"
                  type="text"
                  maxLength={100}
                  value={values.dateOfEstablishment}
                  onChange={(e) =>
                    updateField('dateOfEstablishment', e.target.value)
                  }
                  placeholder="e.g. 2012 or 15 Aug 2012"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="org-affiliation" className={LABEL_CLASS}>
                  Federation / Affiliation
                </label>
                <input
                  id="org-affiliation"
                  type="text"
                  maxLength={150}
                  value={values.affiliation}
                  onChange={(e) => updateField('affiliation', e.target.value)}
                  placeholder="e.g. Karate India Organisation"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="org-description" className={LABEL_CLASS}>
                  Description
                </label>
                <textarea
                  id="org-description"
                  rows={3}
                  maxLength={1000}
                  value={values.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  className={TEXTAREA_CLASS}
                />
              </div>
            </div>
          </fieldset>

          {/* Section 2: Contact & Headquarters */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Contact &amp; Headquarters
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="org-email" className={LABEL_CLASS}>
                  Contact Email
                </label>
                <input
                  id="org-email"
                  type="email"
                  maxLength={200}
                  aria-invalid={Boolean(fieldErrors.contactEmail)}
                  value={values.contactEmail}
                  onChange={(e) => updateField('contactEmail', e.target.value)}
                  placeholder="e.g. office@dojo.org"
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
                <label htmlFor="org-phone" className={LABEL_CLASS}>
                  Contact Phone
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

              <div className="sm:col-span-2">
                <label htmlFor="org-website" className={LABEL_CLASS}>
                  Website
                </label>
                <input
                  id="org-website"
                  type="url"
                  maxLength={300}
                  aria-invalid={Boolean(fieldErrors.website)}
                  value={values.website}
                  onChange={(e) => updateField('website', e.target.value)}
                  placeholder="https://example.org"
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

              <div className="sm:col-span-2">
                <label htmlFor="org-address" className={LABEL_CLASS}>
                  Street Address
                </label>
                <input
                  id="org-address"
                  type="text"
                  maxLength={300}
                  value={values.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  className={INPUT_CLASS}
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
                <label htmlFor="org-language" className={LABEL_CLASS}>
                  Primary Language
                </label>
                <input
                  id="org-language"
                  type="text"
                  maxLength={100}
                  value={values.language}
                  onChange={(e) => updateField('language', e.target.value)}
                  placeholder="e.g. English"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </fieldset>

          {/* Section 3: Billing & Mobile Defaults */}
          <fieldset
            className="space-y-3.5 border-t border-[#EFECE6] pt-5"
            disabled={submitting || !canWrite}
          >
            <legend className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#20232B]">
              Billing Currency &amp; Training Defaults
            </legend>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="org-currency" className={LABEL_CLASS}>
                  Billing Currency
                </label>
                <select
                  id="org-currency"
                  value={values.currency}
                  onChange={(e) => updateField('currency', e.target.value)}
                  className={INPUT_CLASS}
                >
                  {currencyOptions.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="org-uniform" className={LABEL_CLASS}>
                  Default Uniform
                </label>
                <input
                  id="org-uniform"
                  type="text"
                  maxLength={200}
                  value={values.defaultUniform}
                  onChange={(e) =>
                    updateField('defaultUniform', e.target.value)
                  }
                  placeholder="e.g. White Karate Gi"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="org-itemsToBring" className={LABEL_CLASS}>
                  Default Items to Bring
                </label>
                <input
                  id="org-itemsToBring"
                  type="text"
                  maxLength={300}
                  value={values.defaultItemsToBring}
                  onChange={(e) =>
                    updateField('defaultItemsToBring', e.target.value)
                  }
                  placeholder="e.g. Water bottle, sparring gloves, mouthguard"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="org-greeting" className={LABEL_CLASS}>
                  Announcement Greeting
                </label>
                <input
                  id="org-greeting"
                  type="text"
                  maxLength={300}
                  value={values.announcementGreeting}
                  onChange={(e) =>
                    updateField('announcementGreeting', e.target.value)
                  }
                  placeholder="e.g. Oss! Dear Parents and Karatekas,"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="org-closing" className={LABEL_CLASS}>
                  Announcement Closing
                </label>
                <input
                  id="org-closing"
                  type="text"
                  maxLength={300}
                  value={values.announcementClosing}
                  onChange={(e) =>
                    updateField('announcementClosing', e.target.value)
                  }
                  placeholder="e.g. Oss, Federation Administration"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </fieldset>
        </form>
      </div>
    </FormDrawer>
  );
};
