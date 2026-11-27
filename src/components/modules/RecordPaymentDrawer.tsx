import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMutationError,
  MutationErrorState,
  useIdempotentSubmit,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  CreatePaymentRequest,
  Currency,
  PaymentMethod,
} from '../../types/api';
import { Organisation, StudentRecord } from '../../types/viewModels';
import {
  dateStringToInputIso,
  formatDateDDMMYYYY,
  inputIsoToAndroidDate,
} from '../../utils/formatters';
import {
  ANDROID_PAYMENT_METHODS,
  mapStudentFeePlanToPaymentPeriod,
} from '../../utils/validation';
import {
  FORM_CHIP_ACTIVE_CLASS,
  FORM_CHIP_IDLE_CLASS,
  FORM_INPUT_CLASS,
  FORM_INPUT_ERROR_CLASS,
  FORM_LABEL_CLASS,
} from '../../theme/tokens';
import { FormDrawer } from '../ui/FormDrawer';

/**
 * Record Fee Payment — Exact Android Parity (Section 7.1, 6 controls).
 *
 * UI order:
 * 1. Student (dropdown of active students; preselected or first)
 * 2. Amount ({currencySymbol}) * (numeric text, default `500`, required > 0)
 * 3. Payment Method (chips: UPI, Cash, Bank Transfer, Cheque, Other; default UPI)
 * 4. Payment Date * (date picker DD-MM-YYYY, default today, future dates allowed)
 * 5. Receipt Number (default `RCP-{Date.now() % 100000}`, optional)
 * 6. Notes / Transaction Ref (optional)
 *
 * Hidden internal fields derived on save:
 * - `dojoId` & `studentName` from selected student
 * - `feePeriod` from selected student's `feePlan` (`Annual` -> `Annually`, fallback `Monthly`)
 * - `currency` from Organisation (valid API enum fallback `INR`)
 */

const VALID_PAYMENT_CURRENCIES: ReadonlySet<string> = new Set<Currency>([
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'SGD',
  'JPY',
]);

interface RecordPaymentDrawerProps {
  open: boolean;
  selectedDojoId: string;
  preselectedStudentId?: string;
  organisation: Organisation;
  service: DojoFlowDataService;
  orgId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const INPUT_CLASS = FORM_INPUT_CLASS;
const INPUT_ERROR_CLASS = FORM_INPUT_ERROR_CLASS;
const LABEL_CLASS = FORM_LABEL_CLASS;

export const RecordPaymentDrawer: React.FC<RecordPaymentDrawerProps> = ({
  open,
  selectedDojoId,
  preselectedStudentId,
  organisation,
  service,
  orgId,
  onClose,
  onSaved,
}) => {
  const wasOpenRef = useRef<boolean>(false);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadError, setLoadError] = useState<MutationErrorState | null>(null);

  const [studentId, setStudentId] = useState('');
  const [amountStr, setAmountStr] = useState('500');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [paymentDate, setPaymentDate] = useState(() =>
    formatDateDDMMYYYY(new Date()),
  );
  const [receiptNumber, setReceiptNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);

  const createSubmit = useIdempotentSubmit('payment');

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setStudentId(preselectedStudentId ?? '');
      setAmountStr('500');
      setPaymentMethod('UPI');
      setPaymentDate(formatDateDDMMYYYY(new Date()));
      setReceiptNumber(`RCP-${Date.now() % 100000}`);
      setNotes('');
      setAmountError(null);
      setLoadError(null);
      createSubmit.reset();
    }
    wasOpenRef.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preselectedStudentId]);

  useEffect(() => {
    if (!open || service.mode !== 'api' || !service.getAllStudentsInScope) {
      return;
    }

    const controller = new AbortController();
    setLoadingStudents(true);
    setLoadError(null);

    service
      .getAllStudentsInScope(selectedDojoId, orgId, {
        status: 'active',
        signal: controller.signal,
      })
      .then((list) => {
        if (controller.signal.aborted) return;
        setStudents(list);
        setStudentId((prev) => {
          if (prev && list.some((s) => s.id === prev)) return prev;
          if (
            preselectedStudentId &&
            list.some((s) => s.id === preselectedStudentId)
          ) {
            return preselectedStudentId;
          }
          return list[0]?.id ?? '';
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(formatMutationError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingStudents(false);
        }
      });

    return () => controller.abort();
  }, [open, selectedDojoId, orgId, service, preselectedStudentId]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === studentId) ?? null,
    [students, studentId],
  );

  const canWrite = service.mode === 'api' && Boolean(service.createPayment);
  const currencySym = organisation.currencySymbol.trim() || '₹';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite || !service.createPayment || createSubmit.submitting) return;

    if (!selectedStudent) {
      createSubmit.setError({
        code: 'VALIDATION_ERROR',
        message: 'Select a student before recording a payment.',
      });
      return;
    }

    const parsedAmount = Number(amountStr.trim());
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setAmountError('Amount must be a positive number greater than 0.');
      createSubmit.setError({
        code: 'VALIDATION_ERROR',
        message: 'Amount must be greater than zero.',
      });
      return;
    }

    setAmountError(null);

    const orgCurrency = organisation.currencyCode.trim().toUpperCase();
    const validCurrency: Currency = VALID_PAYMENT_CURRENCIES.has(orgCurrency)
      ? (orgCurrency as Currency)
      : 'INR';

    const payload: CreatePaymentRequest = {
      dojoId: selectedStudent.dojoId,
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      amount: parsedAmount,
      paymentMethod,
      feePeriod: mapStudentFeePlanToPaymentPeriod(selectedStudent.feePlan),
      currency: validCurrency,
    };

    if (paymentDate.trim()) {
      payload.paymentDate = paymentDate.trim();
    }
    if (receiptNumber.trim()) {
      payload.receiptNumber = receiptNumber.trim();
    }
    if (notes.trim()) {
      payload.notes = notes.trim();
    }

    const created = await createSubmit.execute((idempotencyKey) =>
      service.createPayment!(orgId, payload, idempotencyKey),
    );
    if (created) {
      onSaved(
        created.replayed
          ? `Payment for ${selectedStudent.name} already recorded (idempotent replay).`
          : `Fee payment recorded for ${selectedStudent.name} (${currencySym}${parsedAmount}).`,
      );
      onClose();
    }
  };

  return (
    <FormDrawer
      open={open}
      title="Record Fee Payment"
      subtitle="Creates an idempotent fee payment receipt synced with DojoFLOW mobile."
      submitting={createSubmit.submitting}
      error={loadError ?? createSubmit.error}
      submitLabel="Confirm Payment"
      submitDisabled={!canWrite || loadingStudents || !selectedStudent}
      formId="record-payment-form"
      onClose={onClose}
    >
      <form
        id="record-payment-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <fieldset
          className="space-y-4"
          disabled={createSubmit.submitting || !canWrite}
        >
          {/* 1. Student */}
          <div>
            <label htmlFor="pay-student" className={LABEL_CLASS}>
              Student
            </label>
            <select
              id="pay-student"
              value={studentId}
              disabled={loadingStudents || students.length === 0}
              onChange={(e) => {
                setStudentId(e.target.value);
                if (createSubmit.error) createSubmit.clearError();
              }}
              className={INPUT_CLASS}
            >
              {loadingStudents ? (
                <option value="">Loading students...</option>
              ) : students.length === 0 ? (
                <option value="">No active students in scope</option>
              ) : (
                students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.rollNumber || s.memberId}) · {s.dojoName}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* 2. Amount ({currencySymbol}) * */}
          <div>
            <label htmlFor="pay-amount" className={LABEL_CLASS}>
              Amount ({currencySym}) <span className="text-[#B92922]">*</span>
            </label>
            <input
              id="pay-amount"
              type="number"
              inputMode="decimal"
              min={0.01}
              step="any"
              required
              aria-invalid={Boolean(amountError)}
              value={amountStr}
              onChange={(e) => {
                setAmountStr(e.target.value);
                if (amountError) setAmountError(null);
                if (createSubmit.error) createSubmit.clearError();
              }}
              className={`${
                amountError ? INPUT_ERROR_CLASS : INPUT_CLASS
              } font-mono-tabular`}
            />
            {amountError && (
              <p className="mt-1 text-[12px] font-medium text-[#B92922]">
                {amountError}
              </p>
            )}
          </div>

          {/* 3. Payment Method chips */}
          <div>
            <span className={LABEL_CLASS}>Payment Method</span>
            <div
              className="mt-2 flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Payment Method"
            >
              {ANDROID_PAYMENT_METHODS.map((method) => {
                const selected = paymentMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-md border px-3.5 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                      selected ? FORM_CHIP_ACTIVE_CLASS : FORM_CHIP_IDLE_CLASS
                    }`}
                  >
                    {method}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Payment Date * */}
          <div>
            <label htmlFor="pay-date" className={LABEL_CLASS}>
              Payment Date <span className="text-[#B92922]">*</span>
            </label>
            <input
              id="pay-date"
              type="date"
              value={dateStringToInputIso(paymentDate)}
              onChange={(e) =>
                setPaymentDate(
                  e.target.value ? inputIsoToAndroidDate(e.target.value) : '',
                )
              }
              className={`${INPUT_CLASS} font-mono-tabular`}
            />
          </div>

          {/* 5. Receipt Number */}
          <div>
            <label htmlFor="pay-receipt" className={LABEL_CLASS}>
              Receipt Number
            </label>
            <input
              id="pay-receipt"
              type="text"
              maxLength={100}
              value={receiptNumber}
              onChange={(e) => setReceiptNumber(e.target.value)}
              className={`${INPUT_CLASS} font-mono-tabular`}
            />
          </div>

          {/* 6. Notes / Transaction Ref */}
          <div>
            <label htmlFor="pay-notes" className={LABEL_CLASS}>
              Notes / Transaction Ref
            </label>
            <input
              id="pay-notes"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. UPI Ref / Bank UTR"
              className={INPUT_CLASS}
            />
          </div>
        </fieldset>
      </form>
    </FormDrawer>
  );
};
