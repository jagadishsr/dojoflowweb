import { Dojo } from '../types/viewModels';
import { DojoFlowDataService } from './types';

const DEFAULT_DOJO_PAGE_SIZE = 100;
const MAX_DOJO_PAGES = 50;

/**
 * Fetches all Dojos for an organisation by following `nextCursor` across pages
 * so organisations with > 100 dojos are loaded completely.
 * Includes cycle detection and AbortSignal forwarding.
 */
export async function fetchAllDojos(
  service: DojoFlowDataService,
  orgId: string,
  signal?: AbortSignal,
): Promise<Dojo[]> {
  const collected: Dojo[] = [];
  const seenIds = new Set<string>();
  const seenCursors = new Set<string>();
  let cursor: string | undefined = undefined;

  for (let pageIndex = 0; pageIndex < MAX_DOJO_PAGES; pageIndex += 1) {
    const page = await service.getDojos(orgId, {
      signal,
      limit: DEFAULT_DOJO_PAGE_SIZE,
      cursor,
    });

    for (const item of page.items) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        collected.push(item);
      }
    }

    const next = page.nextCursor?.trim() || '';
    if (!next || seenCursors.has(next)) {
      break;
    }
    seenCursors.add(next);
    cursor = next;
  }

  return collected;
}
