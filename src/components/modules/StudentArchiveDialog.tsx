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
import { FORM_INPUT_CLASS, FORM_LABEL_CLASS } from '../../theme/tokens';

interface StudentArchiveDialogProps {
  student: StudentRecord | null;
  submitting: boolean;
  error: MutationErrorState | null;
  onConfirm: (payload: UpdateStudentRequest) => void;
  onCancel: () => void;
}

const INPUT_CLASS = FORM_INPUT_CLASS;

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
        className="fixed inset-0 bg-[#171614]/50 backdrop-blur-[2px]"
        onClick={() => {
          if (!submitting) onCancel();
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[470px] rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] shadow-[0_24px_56px_-12px_rgba(23,22,20,0.28)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#EDE8DE] bg-[#FAF8F4] px-6 py-4.5 rounded-t-lg">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                isCurrentlyInactive
                  ? 'bg-[#EDE8DE] text-[#171614]'
                  : 'bg-[#FBF1EF] text-[#B92922]'
              }`}
            >
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2
                id="student-archive-dialog-title"
                className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#171614]"
              >
                {isCurrentlyInactive
                  ? `Reactivate "${student.name}"?`
                  : `Archive "${student.name}"?`}
              </h2>
              <p className="mt-0.5 font-mono-tabular text-[12px] text-[#787268]">
                {student.rollNumber || student.memberId} · {student.dojoName}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close dialog"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#787268] hover:bg-[#EDE8DE] hover:text-[#171614] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-[14px] leading-relaxed text-[#534F49]">
            {isCurrentlyInactive
              ? 'This restores the karateka to Active status across DojoFLOW Web and Android.'
              : 'This marks the karateka as Inactive (Archived) without deleting any attendance sessions, payment receipts, or belt promotion records.'}
          </p>

          {!isCurrentlyInactive ? (
            <div className="space-y-3.5 rounded-md border border-[#EDE8DE] bg-[#FAF8F4] p-4">
              <div>
                <label
                  htmlFor="archive-student-leavingDate"
                  className={FORM_LABEL_CLASS}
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
                  className={`${INPUT_CLASS} font-mono-tabular`}
                />
              </div>

              <div>
                <label
                  htmlFor="archive-student-leavingReason"
                  className={FORM_LABEL_CLASS}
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
            <p className="rounded-md border border-[#EDE8DE] bg-[#FAF8F4] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#534F49]">
              Only status changes to Active. Any previously recorded leaving
              date or reason remains preserved on the student record.
            </p>
          )}

          {!isCurrentlyInactive && (
            <p className="rounded-md border border-[#EDE8DE] bg-[#FAF8F4] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#534F49]">
              Permanent student deletion is intentionally disabled until backend
              dependency checks are verified.
            </p>
          )}

          {(localError || error) && (
            <div
              role="alert"
              className="rounded-md border border-[#EBC4BF] bg-[#FBF1EF] p-3.5 text-[12.5px] text-[#911E19]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B92922]" />
                <div className="min-w-0">
                  <p className="font-semibold">
                    {localError
                      ? `VALIDATION_ERROR: ${localError}`
                      : `${error?.code ? `${error.code}: ` : ''}${error?.message}`}
                  </p>
                  {!localError && error?.requestId && (
                    <p className="mt-0.5 font-mono-tabular text-[11.5px] text-[#787268]">
                      Request ID: {error.requestId}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 rounded-b-lg border-t border-[#EDE8DE] bg-[#FAF8F4] px-6 py-3.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="inline-flex h-9 items-center rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#534F49] hover:border-[#171614] hover:text-[#171614] disabled:opacity-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmClick}
            className={`inline-flex h-9 items-center rounded-md px-4 text-[13px] font-semibold text-white disabled:opacity-50 transition-colors cursor-pointer ${
              isCurrentlyInactive
                ? 'bg-[#171614] hover:bg-[#2E2B27]'
                : 'bg-[#B92922] hover:bg-[#911E19]'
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
