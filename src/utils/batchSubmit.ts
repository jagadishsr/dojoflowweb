import {
  formatMutationError,
  MutationErrorState,
} from '../hooks/useIdempotentSubmit';

export interface BatchItemOutcome<TResult = unknown> {
  index: number;
  label: string;
  item?: TResult;
  skippedAlreadyCommitted?: boolean;
}

export interface BatchFailureInfo {
  index: number;
  label: string;
  error: MutationErrorState;
  rawError: unknown;
}

export interface SequentialBatchOutcome<TResult = unknown> {
  completedAll: boolean;
  succeeded: BatchItemOutcome<TResult>[];
  newlyCommittedCount: number;
  failed: BatchFailureInfo | null;
  remainingLabels: string[];
  committedPayloads: Map<string, TResult>;
}

/**
 * Executes a sequential list of create mutations with deterministic per-item
 * idempotency keys and partial-failure visibility.
 *
 * - Skips any item whose exact payload fingerprint was already committed during
 *   an earlier partial attempt in the same drawer session.
 * - On failure after 1+ items succeeded, stops immediately and reports exact
 *   succeeded, failed, and not-attempted labels so the caller can refresh the
 *   UI immediately without losing visibility of committed records.
 */
export async function executeSequentialBatchCreate<TItem, TResult>(params: {
  items: ReadonlyArray<TItem>;
  baseIdempotencyKey: string;
  keyTag: string;
  getLabel: (item: TItem, index: number) => string;
  getPayloadFingerprint: (item: TItem, index: number) => string;
  previouslyCommitted?: ReadonlyMap<string, TResult>;
  submitOne: (
    item: TItem,
    index: number,
    idempotencyKey: string,
  ) => Promise<TResult>;
}): Promise<SequentialBatchOutcome<TResult>> {
  const {
    items,
    baseIdempotencyKey,
    keyTag,
    getLabel,
    getPayloadFingerprint,
    previouslyCommitted,
    submitOne,
  } = params;

  const committedPayloads = new Map<string, TResult>(
    previouslyCommitted ? Array.from(previouslyCommitted.entries()) : [],
  );
  const succeeded: BatchItemOutcome<TResult>[] = [];
  let newlyCommittedCount = 0;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const label = getLabel(item, i);
    const fingerprint = getPayloadFingerprint(item, i);

    if (committedPayloads.has(fingerprint)) {
      succeeded.push({
        index: i,
        label,
        item: committedPayloads.get(fingerprint),
        skippedAlreadyCommitted: true,
      });
      continue;
    }

    const itemKey =
      items.length === 1
        ? baseIdempotencyKey
        : `${baseIdempotencyKey}-${keyTag}${i + 1}`;

    try {
      const result = await submitOne(item, i, itemKey);
      committedPayloads.set(fingerprint, result);
      newlyCommittedCount += 1;
      succeeded.push({ index: i, label, item: result });
    } catch (err: unknown) {
      const formatted = formatMutationError(err);
      const remainingLabels: string[] = [];
      for (let j = i + 1; j < items.length; j += 1) {
        remainingLabels.push(getLabel(items[j], j));
      }
      return {
        completedAll: false,
        succeeded,
        newlyCommittedCount,
        failed: {
          index: i,
          label,
          error: formatted,
          rawError: err,
        },
        remainingLabels,
        committedPayloads,
      };
    }
  }

  return {
    completedAll: true,
    succeeded,
    newlyCommittedCount,
    failed: null,
    remainingLabels: [],
    committedPayloads,
  };
}

/**
 * Formats a clear, user-facing MutationErrorState summarizing partial batch results.
 */
export function buildPartialBatchErrorState<TResult>(
  outcome: SequentialBatchOutcome<TResult>,
  unitPlural: string,
): MutationErrorState {
  const failed = outcome.failed;
  if (!failed) {
    return { message: `Unable to save ${unitPlural}.` };
  }

  if (outcome.succeeded.length === 0) {
    return {
      ...failed.error,
      message: `${failed.label} failed: ${failed.error.message}`,
    };
  }

  const succeededList = outcome.succeeded.map((s) => s.label).join(', ');
  const remainingPart =
    outcome.remainingLabels.length > 0
      ? ` Not attempted: ${outcome.remainingLabels.join(', ')}.`
      : '';

  return {
    ...failed.error,
    message: `Created ${outcome.succeeded.length} of ${
      outcome.succeeded.length + 1 + outcome.remainingLabels.length
    } ${unitPlural} (${succeededList}). Failed on ${failed.label}: ${
      failed.error.message
    }.${remainingPart} Committed ${unitPlural} have been refreshed; retry to submit only the remaining items.`,
  };
}
