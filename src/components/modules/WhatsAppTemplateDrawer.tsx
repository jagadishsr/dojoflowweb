import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMutationError,
  MutationErrorState,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import { UpdateOrganizationRequest } from '../../types/api';
import { Organisation } from '../../types/viewModels';
import { WHATSAPP_TEMPLATE_FALLBACKS } from '../../utils/validation';
import { FormDrawer } from '../ui/FormDrawer';

/**
 * WhatsApp Announcement Template Settings — Exact Android Parity (Section 1.3, 5 controls).
 *
 * Exact UI order & Android fallbacks:
 * 1. Affiliation Line (`affiliation`)
 * 2. Greeting Line (`announcementGreeting`)
 * 3. Default Uniform (`defaultUniform`)
 * 4. Default Items to Bring (`defaultItemsToBring`)
 * 5. Closing Sign-off (`announcementClosing`)
 *
 * No required-field validation per Android SettingsScreen.
 * Persists via diff-only `PATCH /v1/organizations/:orgId`.
 */

const TEMPLATE_KEYS = [
  'affiliation',
  'announcementGreeting',
  'defaultUniform',
  'defaultItemsToBring',
  'announcementClosing',
] as const;

type TemplateKey = (typeof TEMPLATE_KEYS)[number];
type TemplateValues = Record<TemplateKey, string>;

function buildInitialTemplateValues(org: Organisation): TemplateValues {
  const raw = org.rawProfile;
  return {
    affiliation:
      (raw?.affiliation ?? org.affiliation ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.affiliation,
    announcementGreeting:
      (raw?.announcementGreeting ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.announcementGreeting,
    defaultUniform:
      (raw?.defaultUniform ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.defaultUniform,
    defaultItemsToBring:
      (raw?.defaultItemsToBring ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.defaultItemsToBring,
    announcementClosing:
      (raw?.announcementClosing ?? '').trim() ||
      WHATSAPP_TEMPLATE_FALLBACKS.announcementClosing,
  };
}

function buildStoredBaselineValues(org: Organisation): TemplateValues {
  const raw = org.rawProfile;
  return {
    affiliation: (raw?.affiliation ?? org.affiliation ?? '').trim(),
    announcementGreeting: (raw?.announcementGreeting ?? '').trim(),
    defaultUniform: (raw?.defaultUniform ?? '').trim(),
    defaultItemsToBring: (raw?.defaultItemsToBring ?? '').trim(),
    announcementClosing: (raw?.announcementClosing ?? '').trim(),
  };
}

interface WhatsAppTemplateDrawerProps {
  open: boolean;
  service: DojoFlowDataService;
  orgId: string;
  organisation: Organisation;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const LABEL_CLASS = 'block text-[12px] font-semibold text-[#555B6A]';

export const WhatsAppTemplateDrawer: React.FC<WhatsAppTemplateDrawerProps> = ({
  open,
  service,
  orgId,
  organisation,
  onClose,
  onSaved,
}) => {
  const wasOpenRef = useRef<boolean>(false);
  const loadedOrgIdRef = useRef<string>(orgId);

  const [storedBaseline, setStoredBaseline] = useState<TemplateValues>(() =>
    buildStoredBaselineValues(organisation),
  );
  const [values, setValues] = useState<TemplateValues>(() =>
    buildInitialTemplateValues(organisation),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<MutationErrorState | null>(null);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    const switchedOrg = open && loadedOrgIdRef.current !== orgId;
    if (justOpened || switchedOrg) {
      setStoredBaseline(buildStoredBaselineValues(organisation));
      setValues(buildInitialTemplateValues(organisation));
      setError(null);
      setSubmitting(false);
      loadedOrgIdRef.current = orgId;
    }
    wasOpenRef.current = open;
  }, [open, orgId, organisation]);

  const diffPayload = useMemo<UpdateOrganizationRequest>(() => {
    const patch: UpdateOrganizationRequest = {};
    for (const key of TEMPLATE_KEYS) {
      const nextVal = values[key].trim();
      const prevVal = storedBaseline[key].trim();
      if (nextVal !== prevVal) {
        patch[key] = nextVal;
      }
    }
    return patch;
  }, [values, storedBaseline]);

  const hasChanges = Object.keys(diffPayload).length > 0;
  const canWrite = service.mode === 'api' && Boolean(service.updateOrganisation);

  const updateField = (key: TemplateKey, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite || !service.updateOrganisation || submitting) return;

    if (!hasChanges) {
      setError({
        code: 'VALIDATION_ERROR',
        message: 'No template changes were made.',
      });
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await service.updateOrganisation(orgId, diffPayload);
      onSaved('WhatsApp announcement template settings updated.');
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
      title="WhatsApp Template Settings"
      subtitle="Default lines used when composing WhatsApp class notices and weekly schedule broadcasts."
      submitting={submitting}
      error={error}
      submitLabel="Save Template Settings"
      submitDisabled={!canWrite || !hasChanges}
      formId="whatsapp-template-form"
      onClose={onClose}
    >
      <form
        id="whatsapp-template-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <fieldset className="space-y-4" disabled={submitting || !canWrite}>
          <div>
            <label htmlFor="wa-affiliation" className={LABEL_CLASS}>
              Affiliation Line
            </label>
            <input
              id="wa-affiliation"
              type="text"
              maxLength={200}
              value={values.affiliation}
              onChange={(e) => updateField('affiliation', e.target.value)}
              placeholder={WHATSAPP_TEMPLATE_FALLBACKS.affiliation}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="wa-greeting" className={LABEL_CLASS}>
              Greeting Line
            </label>
            <input
              id="wa-greeting"
              type="text"
              maxLength={300}
              value={values.announcementGreeting}
              onChange={(e) =>
                updateField('announcementGreeting', e.target.value)
              }
              placeholder={WHATSAPP_TEMPLATE_FALLBACKS.announcementGreeting}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="wa-uniform" className={LABEL_CLASS}>
              Default Uniform
            </label>
            <input
              id="wa-uniform"
              type="text"
              maxLength={200}
              value={values.defaultUniform}
              onChange={(e) => updateField('defaultUniform', e.target.value)}
              placeholder={WHATSAPP_TEMPLATE_FALLBACKS.defaultUniform}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="wa-items" className={LABEL_CLASS}>
              Default Items to Bring
            </label>
            <input
              id="wa-items"
              type="text"
              maxLength={300}
              value={values.defaultItemsToBring}
              onChange={(e) =>
                updateField('defaultItemsToBring', e.target.value)
              }
              placeholder={WHATSAPP_TEMPLATE_FALLBACKS.defaultItemsToBring}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="wa-closing" className={LABEL_CLASS}>
              Closing Sign-off
            </label>
            <input
              id="wa-closing"
              type="text"
              maxLength={300}
              value={values.announcementClosing}
              onChange={(e) =>
                updateField('announcementClosing', e.target.value)
              }
              placeholder={WHATSAPP_TEMPLATE_FALLBACKS.announcementClosing}
              className={INPUT_CLASS}
            />
          </div>
        </fieldset>
      </form>
    </FormDrawer>
  );
};
