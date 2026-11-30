/// <reference types="node" />
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { formatSafeMediaLoadError } from '../src/components/ui/AuthenticatedApiImage';
import { mapStudentDtoToViewModel } from '../src/mappers/dojoFlowMappers';
import { DojoFlowApiError, DojoFlowHttpClient } from '../src/services/httpClient';
import { createHttpsApiServiceProvider } from '../src/services/httpsApiServiceProvider';
import {
  acquireAuthenticatedMedia,
  clearAuthenticatedMediaCache,
  getAuthenticatedMediaCacheStats,
  invalidateAuthenticatedMediaUrl,
} from '../src/services/mediaCache';
import {
  buildStudentPatchPayload,
  StudentFormValues,
} from '../src/utils/validation';

const TEST_API_BASE =
  'https://asia-southeast1-gen-lang-client-0221706828.cloudfunctions.net/dojoFlowApi';

function createMockHttpClient() {
  return new DojoFlowHttpClient({
    baseUrl: TEST_API_BASE,
    timeoutMs: 5000,
    idTokenProvider: {
      isPlaceholder: false,
      async getIdToken() {
        return 'TEST_FIREBASE_ID_TOKEN_DO_NOT_LEAK';
      },
    },
    appCheckTokenProvider: {
      isPlaceholder: false,
      async getAppCheckToken() {
        return 'TEST_APPCHECK_TOKEN_DO_NOT_LEAK';
      },
    },
  });
}

test('fetchMediaBlob returns null for genuinely empty photoUrl without issuing network requests', async () => {
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return new Response();
  }) as typeof fetch;

  try {
    const provider = createHttpsApiServiceProvider(createMockHttpClient());
    const result = await provider.fetchMediaBlob!('   ');
    assert.equal(result, null);
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchMediaBlob rejects direct Firebase download-token URLs without leaking tokens or sending ID tokens externally', async () => {
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return new Response();
  }) as typeof fetch;

  const sensitiveDownloadUrl =
    'https://firebasestorage.googleapis.com/v0/b/gen-lang-client-0221706828.firebasestorage.app/o/organisations%2Forg1%2Fdojos%2Fdojo1%2Fstudents%2Fstu1%2Fprofile.jpg?alt=media&token=SECRET_DOWNLOAD_TOKEN_ABC123';

  try {
    const provider = createHttpsApiServiceProvider(createMockHttpClient());
    await assert.rejects(
      () => provider.fetchMediaBlob!(sensitiveDownloadUrl),
      (err: unknown) => {
        assert.ok(err instanceof DojoFlowApiError);
        assert.equal(err.code, 'INVALID_MEDIA_URL');
        assert.equal(err.retryable, false);
        assert.ok(!err.message.includes('SECRET_DOWNLOAD_TOKEN_ABC123'));
        assert.ok(!err.message.includes('firebasestorage.googleapis.com'));
        return true;
      },
    );
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchMediaBlob rejects path traversal and query-injected proxy paths', async () => {
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return new Response();
  }) as typeof fetch;

  try {
    const provider = createHttpsApiServiceProvider(createMockHttpClient());
    for (const badPath of [
      '/v1/organizations/org1/media/studentProfile/../../secret',
      '/v1/organizations/org1/media/studentProfile/stu1?token=LEAK',
      `${TEST_API_BASE}/v1/organizations/org1/students/stu1`,
    ]) {
      await assert.rejects(
        () => provider.fetchMediaBlob!(badPath),
        (err: unknown) => {
          assert.ok(err instanceof DojoFlowApiError);
          assert.equal(err.code, 'INVALID_MEDIA_URL');
          assert.ok(!err.message.includes('LEAK'));
          return true;
        },
      );
    }
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchMediaBlob fetches authenticated proxy bytes with Firebase ID token and App Check header', async () => {
  const capturedRequests: Array<{ url: string; auth: string | null; appCheck: string | null }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    capturedRequests.push({
      url: String(input),
      auth: headers.get('Authorization'),
      appCheck: headers.get('X-Firebase-AppCheck'),
    });
    return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), {
      status: 200,
      headers: { 'Content-Type': 'image/jpeg' },
    });
  }) as typeof fetch;

  try {
    const provider = createHttpsApiServiceProvider(createMockHttpClient());
    const blob = await provider.fetchMediaBlob!(
      '/v1/organizations/org-1/media/studentProfile/stu-1',
    );
    assert.ok(blob instanceof Blob);
    assert.equal(blob.size, 4);
    assert.equal(capturedRequests.length, 1);
    assert.equal(
      capturedRequests[0].url,
      `${TEST_API_BASE}/v1/organizations/org-1/media/studentProfile/stu-1`,
    );
    assert.equal(
      capturedRequests[0].auth,
      'Bearer TEST_FIREBASE_ID_TOKEN_DO_NOT_LEAK',
    );
    assert.equal(
      capturedRequests[0].appCheck,
      'TEST_APPCHECK_TOKEN_DO_NOT_LEAK',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchMediaBlob propagates 404 MEDIA_UNAVAILABLE and 403 ACCESS_DENIED instead of silently returning null', async () => {
  const originalFetch = globalThis.fetch;
  const cases = [
    { status: 404, code: 'MEDIA_UNAVAILABLE', message: 'Image unavailable', requestId: 'req-404' },
    { status: 403, code: 'ACCESS_DENIED', message: 'Forbidden', requestId: 'req-403' },
  ];

  try {
    const provider = createHttpsApiServiceProvider(createMockHttpClient());
    for (const c of cases) {
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            error: { code: c.code, message: c.message, requestId: c.requestId },
          }),
          { status: c.status, headers: { 'Content-Type': 'application/json' } },
        )) as typeof fetch;

      await assert.rejects(
        () =>
          provider.fetchMediaBlob!(
            `${TEST_API_BASE}/v1/organizations/org-1/media/studentProfile/stu-1`,
          ),
        (err: unknown) => {
          assert.ok(err instanceof DojoFlowApiError);
          assert.equal(err.status, c.status);
          assert.equal(err.code, c.code);
          assert.equal(err.requestId, c.requestId);
          return true;
        },
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('formatSafeMediaLoadError categorizes failures cleanly without leaking sensitive tokens', () => {
  const err404 = formatSafeMediaLoadError(
    new DojoFlowApiError({
      status: 404,
      code: 'MEDIA_UNAVAILABLE',
      message: 'https://firebasestorage.googleapis.com/...token=SENSITIVE',
      requestId: 'req-123',
    }),
  );
  assert.equal(err404.code, 'MEDIA_UNAVAILABLE');
  assert.equal(err404.retryable, true);
  assert.equal(err404.requestId, 'req-123');
  assert.ok(!err404.message.includes('SENSITIVE'));

  const err403 = formatSafeMediaLoadError(
    new DojoFlowApiError({
      status: 403,
      code: 'ACCESS_DENIED',
      message: 'Bearer SECRET_JWT',
    }),
  );
  assert.equal(err403.code, 'ACCESS_DENIED');
  assert.equal(err403.retryable, false);
  assert.ok(!err403.message.includes('SECRET_JWT'));

  const err401 = formatSafeMediaLoadError(
    new DojoFlowApiError({
      status: 401,
      code: 'UNAUTHENTICATED',
      message: 'Token expired',
    }),
  );
  assert.equal(err401.code, 'UNAUTHENTICATED');
  assert.equal(err401.retryable, true);

  const errInvalid = formatSafeMediaLoadError(
    new DojoFlowApiError({
      status: 400,
      code: 'INVALID_MEDIA_URL',
      message: 'Bad URL',
    }),
  );
  assert.equal(errInvalid.code, 'INVALID_MEDIA_URL');
  assert.equal(errInvalid.retryable, false);
});

test('buildStudentPatchPayload and updateStudent never submit empty PATCH or photoUrl', async () => {
  const base: StudentFormValues = {
    dojoId: 'dojo-1',
    fullName: 'Meera Krishnan',
    dateOfBirth: '15-06-2012',
    admissionDate: '10-01-2024',
    gender: 'Female',
    currentBelt: 'Green',
    parentGuardianName: 'Krishnan',
    parentGuardianMobile: '+91 98400 77889',
    email: 'meera@example.com',
    trainingMode: 'DOJO',
    feePlan: 'Monthly',
    city: 'Chennai',
  };

  // Unchanged text fields (e.g. after photo-only upload) -> hasChanges === false
  const noDiff = buildStudentPatchPayload({ ...base }, base, 14, 14);
  assert.equal(noDiff.hasChanges, false);
  assert.deepEqual(noDiff.patch, {});

  // Text edit alongside photo upload -> only changed field in patch, never photoUrl
  const cityDiff = buildStudentPatchPayload(
    { ...base, city: 'Coimbatore' },
    base,
    14,
    14,
  );
  assert.equal(cityDiff.hasChanges, true);
  assert.deepEqual(cityDiff.patch, { city: 'Coimbatore' });
  assert.equal('photoUrl' in cityDiff.patch, false);

  // Service-level guard rejects empty PATCH without issuing network call
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return new Response();
  }) as typeof fetch;

  try {
    const provider = createHttpsApiServiceProvider(createMockHttpClient());
    await assert.rejects(
      () => provider.updateStudent!('org-1', 'stu-1', {}),
      (err: unknown) => {
        assert.ok(err instanceof DojoFlowApiError);
        assert.equal(err.status, 422);
        assert.equal(err.code, 'VALIDATION_ERROR');
        return true;
      },
    );
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('updateStudent surfaces 409 PHOTO_TRANSFER_REQUIRED cleanly without retrying', async () => {
  let patchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === 'PATCH' && url.includes('/students/stu-1')) {
      patchCalls += 1;
      return new Response(
        JSON.stringify({
          error: {
            code: 'PHOTO_TRANSFER_REQUIRED',
            message: 'Student photo points to old dojo path.',
            requestId: 'req-transfer-409',
          },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(JSON.stringify({ items: [], nextCursor: null }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const provider = createHttpsApiServiceProvider(createMockHttpClient());
    await assert.rejects(
      () =>
        provider.updateStudent!('org-1', 'stu-1', {
          dojoId: 'dojo-2',
          city: 'Coimbatore',
        }),
      (err: unknown) => {
        assert.ok(err instanceof DojoFlowApiError);
        assert.equal(err.status, 409);
        assert.equal(err.code, 'PHOTO_TRANSFER_REQUIRED');
        assert.equal(err.requestId, 'req-transfer-409');
        assert.equal(err.retryable, false);
        return true;
      },
    );
    assert.equal(patchCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('mapStudentDtoToViewModel resolves relative proxy path against API base URL and preserves empty photoUrl as undefined', () => {
  const withPhoto = mapStudentDtoToViewModel(
    {
      id: 'stu-1',
      orgId: 'org-1',
      dojoId: 'dojo-1',
      fullName: 'Aarav',
      currentBelt: 'White (9th Kyu)',
      photoUrl: '/v1/organizations/org-1/media/studentProfile/stu-1',
    },
    { 'dojo-1': 'Adyar HQ' },
    TEST_API_BASE,
  );
  assert.equal(
    withPhoto.photoUrl,
    `${TEST_API_BASE}/v1/organizations/org-1/media/studentProfile/stu-1`,
  );

  const withoutPhoto = mapStudentDtoToViewModel(
    {
      id: 'stu-2',
      orgId: 'org-1',
      dojoId: 'dojo-1',
      fullName: 'Diya',
      currentBelt: 'Yellow (8th Kyu)',
      photoUrl: '',
    },
    { 'dojo-1': 'Adyar HQ' },
    TEST_API_BASE,
  );
  assert.equal(withoutPhoto.photoUrl, undefined);
});

test('security guardrail: zero direct firebase/storage or firebase/firestore imports in src/', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const violations: string[] = [];

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        const content = fs.readFileSync(fullPath, 'utf8');
        if (
          /from\s+['"]firebase\/(storage|firestore)/.test(content) ||
          /import\s+['"]firebase\/(storage|firestore)/.test(content)
        ) {
          violations.push(path.relative(process.cwd(), fullPath));
        }
      }
    }
  };

  walk(srcRoot);
  assert.deepEqual(violations, []);
});

test('mediaCache deduplicates concurrent fetches and serves subsequent reads from private in-memory cache', async () => {
  let networkFetches = 0;
  let tokenLookups = 0;
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async () => {
    networkFetches += 1;
    await new Promise((r) => setTimeout(r, 15));
    return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), {
      status: 200,
      headers: { 'Content-Type': 'image/jpeg' },
    });
  }) as typeof fetch;

  try {
    const httpClient = new DojoFlowHttpClient({
      baseUrl: TEST_API_BASE,
      timeoutMs: 5000,
      idTokenProvider: {
        isPlaceholder: false,
        async getIdToken() {
          tokenLookups += 1;
          return 'TEST_TOKEN';
        },
      },
      appCheckTokenProvider: {
        isPlaceholder: true,
        async getAppCheckToken() {
          return null;
        },
      },
    });
    const provider = createHttpsApiServiceProvider(httpClient);
    const mediaPath = '/v1/organizations/org-1/media/studentProfile/stu-99';

    // 3 simultaneous mounts (e.g. table row + detail panel + drawer) -> 1 network request
    const [h1, h2, h3] = await Promise.all([
      acquireAuthenticatedMedia(provider, mediaPath),
      acquireAuthenticatedMedia(provider, mediaPath),
      acquireAuthenticatedMedia(provider, mediaPath),
    ]);

    assert.ok(h1?.objectUrl);
    assert.equal(h1?.objectUrl, h2?.objectUrl);
    assert.equal(h2?.objectUrl, h3?.objectUrl);
    assert.equal(networkFetches, 1);
    assert.equal(tokenLookups, 1);

    // Subsequent mount after navigation -> in-memory cache hit, 0 extra network requests
    const h4 = await acquireAuthenticatedMedia(provider, mediaPath);
    assert.equal(h4?.fromCache, true);
    assert.equal(h4?.objectUrl, h1?.objectUrl);
    assert.equal(networkFetches, 1);

    const stats = getAuthenticatedMediaCacheStats(provider);
    assert.equal(stats.networkFetches, 1);
    assert.equal(stats.deduplicated, 2);
    assert.equal(stats.hits, 1);

    h1?.release();
    h2?.release();
    h3?.release();
    h4?.release();

    // Post-upload invalidation forces a fresh authenticated fetch
    invalidateAuthenticatedMediaUrl(provider, mediaPath);
    const h5 = await acquireAuthenticatedMedia(provider, mediaPath);
    assert.equal(h5?.fromCache, false);
    assert.equal(networkFetches, 2);
    h5?.release();

    // Sign-out / session clear drops all cached entries
    clearAuthenticatedMediaCache(provider);
    assert.equal(getAuthenticatedMediaCacheStats(provider).entries, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('mediaCache isolates separate service sessions and never caches error responses', async () => {
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async () => {
    fetchCalls += 1;
    if (fetchCalls === 1) {
      return new Response(
        JSON.stringify({
          error: { code: 'MEDIA_UNAVAILABLE', message: 'Temporary miss' },
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
      status: 200,
      headers: { 'Content-Type': 'image/png' },
    });
  }) as typeof fetch;

  try {
    const providerA = createHttpsApiServiceProvider(createMockHttpClient());
    const providerB = createHttpsApiServiceProvider(createMockHttpClient());
    const mediaPath = '/v1/organizations/org-1/media/studentProfile/stu-77';

    // First attempt returns 404 -> must not be cached
    await assert.rejects(
      () => acquireAuthenticatedMedia(providerA, mediaPath),
      (err: unknown) => err instanceof DojoFlowApiError && err.status === 404,
    );
    assert.equal(getAuthenticatedMediaCacheStats(providerA).entries, 0);

    // Retry succeeds on providerA
    const handleA = await acquireAuthenticatedMedia(providerA, mediaPath);
    assert.ok(handleA?.objectUrl);
    assert.equal(fetchCalls, 2);

    // Separate session providerB does not read providerA's private cache
    const handleB = await acquireAuthenticatedMedia(providerB, mediaPath);
    assert.equal(handleB?.fromCache, false);
    assert.equal(fetchCalls, 3);

    handleA?.release();
    handleB?.release();
    clearAuthenticatedMediaCache(providerA);
    clearAuthenticatedMediaCache(providerB);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
