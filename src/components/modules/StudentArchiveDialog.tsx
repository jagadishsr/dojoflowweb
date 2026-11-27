import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import { MutationErrorState } from '../../hooks/useIdempotentSubmit';
import { UpdateStudentRequest } from '../../types/api';
import { StudentRecord } from '../../types/viewModels';
import {
  dateStringToInputIso,
  formatDateDDMMYYYY,
  inputIsoToAndroidDate,
} from '../../utils/formatters';
import { validateOptionalIsoDate } from '../../utils/validation';

interface StudentArchiveDialogProps {
  student: StudentRecord | null;
  submitting: boolean;
  error: MutationErrorState | null;
  onConfirm: (payload: UpdateStudentRequest) => void;
  onCancel: () => void;
}

const INPUT_CLASS =
  'mt-1 h-9 w-full rounded-lg border border-[#E7E5E0] bg-[#FFFFFF] px-3 text-[13px] text-[#20232B] placeholder:text-[#9CA2B0] focus:border-[#20232B] focus:outline-none disabled:bg-[#F7F6F3]';

/**
 * Accessible Archive / Reactivate modal for Students.
 *
 * Mandatory business rules enforced:
 * - Archiving sends `status: 'inactive'` plus optional `leavingDate` (DD-MM-YYYY) & `leavingReason`.
 * - Reactivating sends ONLY `{ status: 'active' }` and strictly preserves any
 *   existing `leavingDate` and `leavingReason`.
 * - Never exposes hard deletion.
 */
export const StudentArchiveDialog: React.FC<StudentArchiveDialogProps> = ({
  student,
  submitting,
  error,
  onConfirm,
  onCancel,
}) => {
  const open = student !== null;
  const isCurrentlyInactive = Boolean(
    student &&
      (student.apiStatus === 'inactive' ||
        (student.status ?? 'active').toLowerCase() === 'inactive'),
  );

  const [leavingDate, setLeavingDate] = useState<string>('');
  const [leavingReason, setLeavingReason] = useState<string>('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    setLeavingDate(
      student.leavingDate?.trim() || formatDateDDMMYYYY(new Date()),
    );
    setLeavingReason(student.leavingReason?.trim() || '');
    setLocalError(null);
  }, [student]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onCancel]);

  if (!student) return null;

  const handleConfirmClick = () => {
    if (submitting) return;
    if (isCurrentlyInactive) {
      // Strictly send ONLY status: 'active' — preserve leavingDate and leavingReason
      onConfirm({ status: 'active' });
      return;
    }

    const trimmedDate = leavingDate.trim();
    const dateError = validateOptionalIsoDate(
      trimmedDate,
      'Leaving date',
      student.leavingDate,
    );
    if (dateError) {
      setLocalError(dateError);
      return;
    }

    setLocalError(null);
    const payload: UpdateStudentRequest = { status: 'inactive' };
    if (trimmedDate) {
      payload.leavingDate = trimmedDate;
    }
    const trimmedReason = leavingReason.trim();
    if (trimmedReason) {
      payload.leavingReason = trimmedReason;
    }
    onConfirm(payload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-archive-dialog-title"
    >
      <div
        className="fixed inset-0 bg-[#20232B]/45"
        onClick={() => {
          if (!submitting) onCancel();
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[460px] rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#EFECE6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                isCurrentlyInactive
                  ? 'bg-[#F7F6F3] text-[#20232B]'
                  : 'bg-[#FDF2F3] text-[#C9212B]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="student-archive-dialog-title"
                className="text-[15.5px] font-bold tracking-[-0.015em] text-[#20232B]"
              >
                {isCurrentlyInactive
                  ? `Reactivate "${student.name}"?`
                  : `Archive "${student.name}"?`}
              </h2>
              <p className="text-[11.5px] text-[#7B8190] tabular-nums">
                {student.rollNumber || student.memberId} · {student.dojoName}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close dialog"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#7B8190] hover:bg-[#F7F6F3] hover:text-[#20232B] disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <p className="text-[13.5px] leading-relaxed text-[#555B6A]">
            {isCurrentlyInactive
              ? 'This restores the karateka to Active status across DojoFLOW Web and Android.'
              : 'This marks the karateka as Inactive (Archived) without deleting any attendance sessions, payment receipts, or belt promotion records.'}
          </p>

          {!isCurrentlyInactive ? (
            <div className="space-y-3 rounded-lg border border-[#EFECE6] bg-[#FBFBF9] p-3.5">
              <div>
                <label
                  htmlFor="archive-student-leavingDate"
                  className="block text-[12px] font-semibold text-[#555B6A]"
                >
                  Leaving Date (Optional)
                </label>
                <input
                  id="archive-student-leavingDate"
                  type="date"
                  disabled={submitting}
                  value={dateStringToInputIso(leavingDate)}
                  onChange={(e) => {
                    setLeavingDate(
                      e.target.value ? inputIsoToAndroidDate(e.target.value) : '',
                    );
                    if (localError) setLocalError(null);
                  }}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="archive-student-leavingReason"
                  className="block text-[12px] font-semibold text-[#555B6A]"
                >
                  Leaving Reason (Optional)
                </label>
                <input
                  id="archive-student-leavingReason"
                  type="text"
                  maxLength={300}
                  disabled={submitting}
                  value={leavingReason}
                  onChange={(e) => setLeavingReason(e.target.value)}
                  placeholder="e.g. Relocated, Academic exams, Paused training"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          ) : (
            <p className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3 py-2 text-[12px] text-[#555B6A]">
              Only status changes to Active. Any previously recorded leaving
              date or reason remains preserved on the student record.
            </p>
          )}

          {!isCurrentlyInactive && (
            <p className="rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-3 py-2 text-[12px] text-[#555B6A]">
              Permanent student deletion is intentionally disabled until backend
              dependency checks are verified.
            </p>
          )}

          {(localError || error) && (
            <div
              role="alert"
              className="rounded-lg border border-[#F1C5C8] bg-[#FDF2F3] p-3 text-[12px] text-[#971923]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9212B]" />
                <div className="min-w-0">
                  <p className="font-semibold">
                    {localError
                      ? `VALIDATION_ERROR: ${localError}`
                      : `${error?.code ? `${error.code}: ` : ''}${error?.message}`}
                  </p>
                  {!localError && error?.requestId && (
                    <p className="mt-0.5 text-[11px] text-[#7B8190] tabular-nums">
                      Request ID: {error.requestId}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 rounded-b-xl border-t border-[#EFECE6] bg-[#FBFBF9] px-5 py-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="inline-flex h-9 items-center rounded-lg border border-[#D6D3CC] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#555B6A] hover:border-[#20232B] hover:text-[#20232B] disabled:opacity-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmClick}
            className={`inline-flex h-9 items-center rounded-lg px-4 text-[13px] font-semibold text-white disabled:opacity-50 transition-colors cursor-pointer ${
              isCurrentlyInactive
                ? 'bg-[#20232B] hover:bg-[#323642]'
                : 'bg-[#C9212B] hover:bg-[#971923]'
            }`}
          >
            {submitting
              ? 'Updating...'
              : isCurrentlyInactive
                ? 'Reactivate Student'
                : 'Archive Student'}
          </button>
        </div>
      </div>
    </div>
  );
};
