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

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const INPUT_ERROR_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#C9212B] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#971923] focus:outline-none disabled:bg-[#F7F6F3]';
const TEXTAREA_CLASS =
  'mt-1 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';
const TEXTAREA_ERROR_CLASS =
  'mt-1 w-full rounded-lg border border-[#C9212B] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#971923] focus:outline-none disabled:bg-[#F7F6F3]';
const LABEL_CLASS = 'block text-[12px] font-semibold text-[#555B6A]';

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
          <div className="rounded-lg border border-[#E9D2A6] bg-[#FFFBF2] px-3.5 py-2.5 text-[12px] text-[#7A4B0B]">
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
                Notice Subject <span className="text-[#C9212B]">*</span>
              </label>
              <span
                className={`text-[11px] tabular-nums ${
                  title.trim().length > BACKEND_MAX_LENGTHS.noticeTitle
                    ? 'font-semibold text-[#C9212B]'
                    : 'text-[#7B8190]'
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
              <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                {fieldErrors.title}
              </p>
            )}
          </div>

          {/* 2. Announcement Message * */}
          <div>
            <label htmlFor="notice-message" className={LABEL_CLASS}>
              Announcement Message <span className="text-[#C9212B]">*</span>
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
              <p className="mt-1 text-[11.5px] font-medium text-[#C9212B]">
                {fieldErrors.message}
              </p>
            )}
          </div>
        </fieldset>
      </form>
    </FormDrawer>
  );
};
