import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import { CreateAnnouncementRequest } from '../../types/api';
import { Dojo } from '../../types/viewModels';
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

/**
 * Publish Class Notice — Exact Android Parity (Section 5.4, 2 fields).
 *
 * UI controls:
 * 1. Notice Subject * (`title`, defaults to `Class Notice - {selected dojo shortName || name}`, required nonblank)
 * 2. Announcement Message * (`message`, multiline, required nonblank)
 *
 * Dojo association, author, and timestamp are supplied internally.
 */

interface PublishNoticeDrawerProps {
  open: boolean;
  dojos: Dojo[];
  selectedDojoId: string;
  service: DojoFlowDataService;
  orgId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const INPUT_CLASS = FORM_INPUT_CLASS;
const INPUT_ERROR_CLASS = FORM_INPUT_ERROR_CLASS;
const TEXTAREA_CLASS = FORM_TEXTAREA_CLASS;
const TEXTAREA_ERROR_CLASS = FORM_TEXTAREA_ERROR_CLASS;
const LABEL_CLASS = FORM_LABEL_CLASS;

export const PublishNoticeDrawer: React.FC<PublishNoticeDrawerProps> = ({
  open,
  dojos,
  selectedDojoId,
  service,
  orgId,
  onClose,
  onSaved,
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

  const defaultSubject = useMemo(() => {
    const label = resolvedDojo?.shortName?.trim() || resolvedDojo?.name?.trim();
    return label ? `Class Notice - ${label}` : 'Class Notice';
  }, [resolvedDojo]);

  const wasOpenRef = useRef<boolean>(false);
  const [title, setTitle] = useState(defaultSubject);
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    message?: string;
  }>({});

  const createSubmit = useIdempotentSubmit('announcement');

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setTitle(defaultSubject);
      setMessage('');
      setFieldErrors({});
      createSubmit.reset();
    }
    wasOpenRef.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultSubject]);

  const canWrite = service.mode === 'api' && Boolean(service.createAnnouncement);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite || !service.createAnnouncement || createSubmit.submitting) {
      return;
    }

    if (!resolvedDojo) {
      createSubmit.setError({
        code: 'VALIDATION_ERROR',
        message:
          'Select a specific Dojo branch from the top scope selector before publishing a class notice.',
      });
      return;
    }

    const nextErrors: { title?: string; message?: string } = {};
    if (!title.trim()) {
      nextErrors.title = 'Notice Subject is required.';
    } else {
      const titleLengthError = validateMaxLength(
        title,
        BACKEND_MAX_LENGTHS.noticeTitle,
        'Notice Subject',
      );
      if (titleLengthError) nextErrors.title = titleLengthError;
    }
    if (!message.trim()) {
      nextErrors.message = 'Announcement Message is required.';
    } else {
      const messageLengthError = validateMaxLength(
        message,
        BACKEND_MAX_LENGTHS.noticeMessage,
        'Announcement Message',
      );
      if (messageLengthError) nextErrors.message = messageLengthError;
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const err: MutationErrorState = {
        code: 'VALIDATION_ERROR',
        message:
          nextErrors.title ??
          nextErrors.message ??
          'Please complete all required fields.',
      };
      createSubmit.setError(err);
      return;
    }

    setFieldErrors({});
    const payload: CreateAnnouncementRequest = {
      dojoId: resolvedDojo.id,
      title: title.trim(),
      message: message.trim(),
      targetAudience: 'Parents & Students',
    };

    const created = await createSubmit.execute((idempotencyKey) =>
      service.createAnnouncement!(orgId, payload, idempotencyKey),
    );
    if (created) {
      onSaved(
        created.replayed
          ? `Notice "${created.item.title}" already published (idempotent replay).`
          : `Class notice "${created.item.title}" published.`,
      );
      onClose();
    }
  };

  return (
    <FormDrawer
      open={open}
      title="Publish Class Notice"
      subtitle={
        resolvedDojo
          ? `Target branch: ${resolvedDojo.name} · Parents & Students`
          : 'Select a specific Dojo branch in the top bar to publish a notice.'
      }
      submitting={createSubmit.submitting}
      error={createSubmit.error}
      submitLabel="Publish Notice"
      submitDisabled={!canWrite || !resolvedDojo}
      formId="publish-notice-form"
      onClose={onClose}
    >
      <form
        id="publish-notice-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        {!resolvedDojo && (
          <div className="rounded-md border border-[#E8CFA4] bg-[#FDF6EB] px-4 py-3 text-[12.5px] leading-relaxed text-[#7A4309]">
            Multiple active dojo branches exist. Switch the top dojo selector from{' '}
            <span className="font-semibold">All Dojos</span> to a specific branch
            before publishing a class notice.
          </div>
        )}

        <fieldset
          className="space-y-4"
          disabled={createSubmit.submitting || !canWrite}
        >
          {/* 1. Notice Subject * */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="notice-title" className={LABEL_CLASS}>
                Notice Subject <span className="text-[#B92922]">*</span>
              </label>
              <span
                className={`font-mono-tabular text-[11.5px] ${
                  title.trim().length > BACKEND_MAX_LENGTHS.noticeTitle
                    ? 'font-semibold text-[#B92922]'
                    : 'text-[#787268]'
                }`}
              >
                {title.trim().length}/{BACKEND_MAX_LENGTHS.noticeTitle}
              </span>
            </div>
            <input
              id="notice-title"
              type="text"
              maxLength={BACKEND_MAX_LENGTHS.noticeTitle}
              required
              aria-invalid={Boolean(fieldErrors.title)}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) {
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }
                if (createSubmit.error) createSubmit.clearError();
              }}
              className={fieldErrors.title ? INPUT_ERROR_CLASS : INPUT_CLASS}
            />
            {fieldErrors.title && (
              <p className="mt-1 text-[12px] font-medium text-[#B92922]">
                {fieldErrors.title}
              </p>
            )}
          </div>

          {/* 2. Announcement Message * */}
          <div>
            <label htmlFor="notice-message" className={LABEL_CLASS}>
              Announcement Message <span className="text-[#B92922]">*</span>
            </label>
            <textarea
              id="notice-message"
              rows={6}
              maxLength={2000}
              required
              aria-invalid={Boolean(fieldErrors.message)}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (fieldErrors.message) {
                  setFieldErrors((prev) => ({ ...prev, message: undefined }));
                }
                if (createSubmit.error) createSubmit.clearError();
              }}
              placeholder="e.g. Sunday special Kata & Kumite session will begin at 07:30 AM. Please wear full white Gi and bring water bottle."
              className={
                fieldErrors.message ? TEXTAREA_ERROR_CLASS : TEXTAREA_CLASS
              }
            />
            {fieldErrors.message && (
              <p className="mt-1 text-[12px] font-medium text-[#B92922]">
                {fieldErrors.message}
              </p>
            )}
          </div>
        </fieldset>
      </form>
    </FormDrawer>
  );
};
