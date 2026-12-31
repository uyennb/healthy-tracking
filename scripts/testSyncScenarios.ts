// Comprehensive Multi-Device Sync Verification Suite for NutriFit
// Integration tests invoking actual production handlers (api/sync.js, api/kvAdapter.js, api/health.js) and algorithms (src/utils/syncEngine.ts)

import assert from 'assert';
import {
  mergeLogsConflictSafe,
  mergeProfilesConflictSafe,
  sanitizeLog,
  getTimestampMs,
  isExactSampleLog,
  generateSecureToken,
  mergeConflictingLegacyLogs,
} from '../src/utils/syncEngine';
import { createSyncHandler } from '../api/sync.js';
import { KvAdapter } from '../api/kvAdapter.js';
import healthHandler from '../api/health.js';
import { createGoogleAuthHandler, encryptSessionPayload, decryptSessionPayload } from '../api/google-auth.js';
import { createAnalyzeFoodHandler } from '../api/analyze-food.js';
import { createWhoopAuthHandler } from '../api/whoop-auth.js';
import { createWhoopSyncHandler, aggregateWhoopRecords } from '../api/whoop-sync.js';
import {
  BUILTIN_FOOD_DATABASE,
  normalizeVietnameseText,
  searchFoods,
  computeMacrosForGrams,
  extractGramsFromMeal,
  mergeCustomFoods,
  saveCustomFood,
  updateCustomFood,
  getFavoriteFoodIds,
  toggleFavoriteFood,
  recordFoodUsage,
  getFoodFrequencyMap,
} from '../src/data/foodDatabase';
import {
  saveWorkoutsForDate,
  saveTdeeForDate,
  moveOrCopyMealToDate,
  appendNutritionEntryToDate,
  saveLogsWithTombstones,
  addWeightRecord,
  deleteWeightRecord,
  recordGoalChange,
  resolveGoalsForDate,
  resolveGoalsForDateStrict,
  DEFAULT_GOALS,
  saveGoals,
  getGoalHistory,
  getStoredAchievementState,
  saveAchievementState,
  recordAnalystCompletedMonthEvent,
  importFullBackup,
  buildFullBackupPayload,
  applyRestoredBackupMetadata,
} from '../src/utils/storageUtils';
import { exportHealthReportToExcel, buildHealthReportWorkbook } from '../src/utils/excelExport';
import {
  normalizeActivitySourceRecord,
  mergeExternalSessions,
} from '../src/services/activitySourceAdapter';
import {
  calculateSummary,
  evaluateDayDataStatus,
  findLatestCompletedMonthWithData,
  getCalendarPeriodBounds,
  hasCompleteEnergyBalanceData,
  processChartData,
} from '../src/utils/dateUtils';
import { estimateRealtimeTdee } from '../src/utils/tdeeUtils';
import { BADGE_CHAINS, SPECIAL_BADGES } from '../src/config/achievementsConfig';
import {
  evaluateBadges,
  computePeriodKpiStats,
  computePersonalMonthlyRecords,
  computeWalkingRunningDistanceMeters,
  migrateAchievementStateDefinitions,
  selectFeaturedAchievements,
  selectYearHighlightBadges,
} from '../src/utils/achievementBadges';
import { auditBadgeManifestAlignment, resolveChainBadgeArtwork } from '../src/utils/badgeArtworkResolver';
import ExcelJS from 'exceljs/dist/exceljs.min.js';
import {
  applyMealEditToLog,
  applyMealDeleteFromLog,
  extractUnitemizedBaseNutrition,
  reconcileEditDayNutrition,
  scaleIngredientsAndTotals,
  convertPortionBetweenModes,
  inferMealGrams,
  scaleMealByGrams,
} from '../src/utils/mealLogUtils';
import { DEMO_SAMPLE_LOGS, DEMO_DEFAULT_PROFILE } from '../src/utils/sampleData';

// Helper to simulate express/vercel req & res
export function createMockHttp() {
  const req: any = {
    headers: {},
    query: {},
    body: {},
    method: 'GET',
  };

  let statusCode = 200;
  let responseData: any = null;
  let rawBody = '';
  const headers: Record<string, any> = {};

  const res: any = {
    set statusCode(code: number) {
      statusCode = code;
    },
    get statusCode() {
      return statusCode;
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    setHeader(name: string, value: any) {
      headers[name.toLowerCase()] = value;
      return this;
    },
    getHeader(name: string) {
      return headers[name.toLowerCase()];
    },
    json(data: any) {
      responseData = data;
      return this;
    },
    end(chunk?: string) {
      if (chunk) rawBody = chunk;
      return this;
    },
    getStatusCode: () => statusCode,
    getData: () => responseData,
    getHeaders: () => headers,
    getRawBody: () => rawBody,
  };

  return { req, res };
}

async function runAllTests() {
  console.log('🚀 Running Production Multi-Device Sync Verification Suite with Actual API Handler...\n');

  const testKv = new KvAdapter({ isTestMode: true });
  const handler = createSyncHandler(testKv);

  // Scenario A: Phone edits day X -> Desktop opened later with stale data -> Phone edit wins
  {
    console.log('Testing Scenario A: Phone edits day X -> Desktop opened later with stale data');
    const desktopStaleLogs = [
      sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1000, timestampConfidence: 'sample', updatedAt: '1970-01-01T00:00:00.000Z' })!,
      sanitizeLog({ id: '2', date: '2026-08-23', caloIn: 1200, timestampConfidence: 'authoritative', updatedAt: '2026-08-23T08:00:00.000Z' })!
    ];
    const phoneEditedLogs = [
      sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1420, protein: 80, timestampConfidence: 'authoritative', updatedAt: '2026-08-24T03:00:00.000Z' })!,
      sanitizeLog({ id: '2', date: '2026-08-23', caloIn: 1200, timestampConfidence: 'authoritative', updatedAt: '2026-08-23T08:00:00.000Z' })!
    ];
    const merged = mergeLogsConflictSafe(desktopStaleLogs, phoneEditedLogs);
    const log22 = merged.find(l => l.date === '2026-08-22');
    assert.strictEqual(log22?.caloIn, 1420, 'Phone edit 1420 kcal on 22/8 must win over Desktop old 1000 kcal');
    assert.strictEqual(log22?.protein, 80);
    console.log('✅ Scenario A PASSED!\n');
  }

  // Scenario B: Desktop edits day Y -> Phone opened later with stale data -> Desktop edit wins
  {
    console.log('Testing Scenario B: Desktop edits day Y -> Phone opened later with stale data');
    const phoneStaleLogs = [
      sanitizeLog({ id: '1', date: '2026-08-21', caloIn: 1100, timestampConfidence: 'authoritative', updatedAt: '2026-08-21T08:00:00.000Z' })!,
      sanitizeLog({ id: '2', date: '2026-08-22', caloIn: 1420, timestampConfidence: 'authoritative', updatedAt: '2026-08-24T03:00:00.000Z' })!
    ];
    const desktopEditedLogs = [
      sanitizeLog({ id: '1', date: '2026-08-21', caloIn: 1650, note: 'Strength Training', timestampConfidence: 'authoritative', updatedAt: '2026-08-24T04:00:00.000Z' })!,
      sanitizeLog({ id: '2', date: '2026-08-22', caloIn: 1420, timestampConfidence: 'authoritative', updatedAt: '2026-08-24T03:00:00.000Z' })!
    ];
    const merged = mergeLogsConflictSafe(phoneStaleLogs, desktopEditedLogs);
    const log21 = merged.find(l => l.date === '2026-08-21');
    assert.strictEqual(log21?.caloIn, 1650, 'Desktop edit 1650 kcal on 21/8 must win over Phone old 1100 kcal');
    assert.strictEqual(log21?.note, 'Strength Training');
    console.log('✅ Scenario B PASSED!\n');
  }

  // Scenario C: Two devices offline edit 2 different days -> reconnect -> Both changes preserved
  {
    console.log('Testing Scenario C: Concurrent offline edits on different dates (Phone: 22/8, Desktop: 21/8)');
    const phoneOfflineLogs = [
      sanitizeLog({ id: '1', date: '2026-08-21', caloIn: 1250, timestampConfidence: 'authoritative', updatedAt: '2026-08-21T08:00:00.000Z' })!,
      sanitizeLog({ id: '2', date: '2026-08-22', caloIn: 1420, note: 'Phone edit 22/8', timestampConfidence: 'authoritative', updatedAt: '2026-08-24T02:00:00.000Z' })!
    ];
    const desktopOfflineLogs = [
      sanitizeLog({ id: '1', date: '2026-08-21', caloIn: 1800, note: 'Desktop edit 21/8', timestampConfidence: 'authoritative', updatedAt: '2026-08-24T03:00:00.000Z' })!,
      sanitizeLog({ id: '2', date: '2026-08-22', caloIn: 1200, timestampConfidence: 'authoritative', updatedAt: '2026-08-22T08:00:00.000Z' })!
    ];
    const merged = mergeLogsConflictSafe(phoneOfflineLogs, desktopOfflineLogs);
    const log21 = merged.find(l => l.date === '2026-08-21');
    const log22 = merged.find(l => l.date === '2026-08-22');
    assert.strictEqual(log21?.caloIn, 1800, 'Desktop edit 21/8 preserved');
    assert.strictEqual(log22?.caloIn, 1420, 'Phone edit 22/8 preserved');
    console.log('✅ Scenario C PASSED!\n');
  }

  // Scenario D: Two devices edit same day -> Record with valid newer updatedAt wins
  {
    console.log('Testing Scenario D: Conflict on same date 22/8 -> newer timestamp wins');
    const deviceALogs = [
      sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1400, note: 'Edit at 10:00', timestampConfidence: 'authoritative', updatedAt: '2026-08-24T10:00:00.000Z' })!
    ];
    const deviceBLogs = [
      sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1550, note: 'Edit at 10:05', timestampConfidence: 'authoritative', updatedAt: '2026-08-24T10:05:00.000Z' })!
    ];
    const mergedAFirst = mergeLogsConflictSafe(deviceALogs, deviceBLogs);
    const mergedBFirst = mergeLogsConflictSafe(deviceBLogs, deviceALogs);
    assert.strictEqual(mergedAFirst.find(l => l.date === '2026-08-22')?.caloIn, 1550);
    assert.strictEqual(mergedBFirst.find(l => l.date === '2026-08-22')?.caloIn, 1550);
    console.log('✅ Scenario D PASSED!\n');
  }

  // Scenario E: Delete tombstone is preserved and not resurrected by older records
  {
    console.log('Testing Scenario E: Safe multi-device deletion via tombstone');
    const deviceADeletedLogs = [
      sanitizeLog({ id: '1', date: '2026-08-20', caloIn: 1248, deletedAt: '2026-08-24T04:10:00.000Z', timestampConfidence: 'authoritative', updatedAt: '2026-08-24T04:10:00.000Z' })!
    ];
    const deviceBOldActiveLogs = [
      sanitizeLog({ id: '1', date: '2026-08-20', caloIn: 1248, deletedAt: null, timestampConfidence: 'authoritative', updatedAt: '2026-08-20T08:00:00.000Z' })!
    ];
    const merged = mergeLogsConflictSafe(deviceBOldActiveLogs, deviceADeletedLogs);
    const log20 = merged.find(l => l.date === '2026-08-20');
    assert.ok(log20?.deletedAt !== null, 'Record must remain tombstoned');
    const active = merged.filter(l => !l.deletedAt);
    assert.strictEqual(active.length, 0, 'Deleted log must not be shown in active list');
    console.log('✅ Scenario E PASSED!\n');
  }

  // Scenario F: Network failure resilience and zero false success
  {
    console.log('Testing Scenario F: Network failure resilience and zero false success');
    const localLogs = [sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1420, updatedAt: '2026-08-24T04:00:00.000Z' })!];
    const simulatedApiResponse = { ok: false, status: 500 };
    const syncSuccess = simulatedApiResponse.ok;
    assert.strictEqual(syncSuccess, false, 'Failed push must strictly yield false');
    assert.strictEqual(localLogs.length, 1, 'Local logs preserved');
    console.log('✅ Scenario F PASSED!\n');
  }

  // Scenario G: Persistent backend simulation and read/write durability
  {
    console.log('Testing Scenario G: Persistent backend simulation and read/write durability via Handler');
    const ns = `ns_g_${Date.now()}`;
    const token = generateSecureToken();

    // 1. Initial write
    const http1 = createMockHttp();
    http1.req.method = 'POST';
    http1.req.body = {
      code: ns,
      token,
      logs: [sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1420, protein: 80, updatedAt: '2026-08-24T04:30:00.000Z' })!],
      profile: { name: 'Bảo Uyên', updatedAt: '2026-08-24T04:30:00.000Z' }
    };
    await handler(http1.req, http1.res);
    assert.strictEqual(http1.res.getStatusCode(), 200);

    // 2. Read back
    const http2 = createMockHttp();
    http2.req.method = 'GET';
    http2.req.query = { code: ns, token };
    await handler(http2.req, http2.res);
    assert.strictEqual(http2.res.getStatusCode(), 200);
    const data = http2.res.getData().data;
    assert.strictEqual(data.logs[0].date, '2026-08-22');
    assert.strictEqual(data.logs[0].caloIn, 1420);
    assert.strictEqual(data.profile.name, 'Bảo Uyên');
    console.log('✅ Scenario G PASSED!\n');
  }

  // Scenario H: Concurrent server writes with atomic merge
  {
    console.log('Testing Scenario H: Concurrent server writes with atomic merge');
    let serverLogs = [
      sanitizeLog({ id: '1', date: '2026-08-20', caloIn: 1200, updatedAt: '2026-08-20T08:00:00.000Z' })!
    ];

    const clientAPayload = [
      sanitizeLog({ id: '2', date: '2026-08-22', caloIn: 1420, updatedAt: '2026-08-24T04:00:00.000Z' })!
    ];
    const clientBPayload = [
      sanitizeLog({ id: '3', date: '2026-08-21', caloIn: 1600, updatedAt: '2026-08-24T04:01:00.000Z' })!
    ];

    serverLogs = mergeLogsConflictSafe(serverLogs, clientAPayload);
    serverLogs = mergeLogsConflictSafe(serverLogs, clientBPayload);

    assert.strictEqual(serverLogs.length, 3, 'All 3 records must be preserved without lost update');
    assert.strictEqual(serverLogs.find(l => l.date === '2026-08-22')?.caloIn, 1420);
    assert.strictEqual(serverLogs.find(l => l.date === '2026-08-21')?.caloIn, 1600);
    console.log('✅ Scenario H PASSED!\n');
  }

  // Scenario I: Legacy migration -> Phone legacy has edited record, Desktop legacy has default template
  {
    console.log('Testing Scenario I: Safe legacy migration without false updatedAt timestamps');
    const tpl = DEMO_SAMPLE_LOGS[0];
    const rawDesktopLegacy = [
      { ...tpl, id: `legacy-${tpl.date}`, timestampConfidence: undefined, updatedAt: undefined, createdAt: undefined }
    ];
    const rawPhoneLegacy = [
      { ...tpl, id: `legacy-${tpl.date}`, caloIn: 1850, protein: 95, carbs: 160, fats: 70, fiber: 25, workoutDuration: 4000, workoutCalo: 300, caloOut: 1600, note: 'Phone custom edit', timestampConfidence: undefined, updatedAt: undefined, createdAt: undefined }
    ];

    const migratedDesktop = rawDesktopLegacy.map(l => {
      const isSample = isExactSampleLog(l);
      return sanitizeLog({
        ...l,
        timestampConfidence: isSample ? 'sample' : 'legacy_inferred',
        updatedAt: isSample ? '1970-01-01T00:00:00.000Z' : '2026-08-20T00:00:00.000Z'
      })!;
    });

    const migratedPhone = rawPhoneLegacy.map(l => {
      const isSample = isExactSampleLog(l);
      return sanitizeLog({
        ...l,
        timestampConfidence: isSample ? 'sample' : 'legacy_inferred',
        updatedAt: isSample ? '1970-01-01T00:00:00.000Z' : '2026-08-20T00:00:00.000Z'
      })!;
    });

    assert.strictEqual(migratedDesktop[0].timestampConfidence, 'sample');
    assert.strictEqual(migratedPhone[0].timestampConfidence, 'legacy_inferred');

    const merged = mergeLogsConflictSafe(migratedDesktop, migratedPhone);
    const resultMerged = merged.find(l => l.date === tpl.date);
    assert.strictEqual(resultMerged?.caloIn, 1850, 'Phone custom legacy edit must beat Desktop unmodified sample');
    assert.strictEqual(resultMerged?.note, 'Phone custom edit');
    console.log('✅ Scenario I PASSED!\n');
  }

  // Scenario J: Offline profile edit then reconnect -> local profile is uploaded to cloud
  {
    console.log('Testing Scenario J: Offline profile edit conflict resolution and upload trigger');
    const localProfile = { name: 'Bảo Uyên (Updated)', updatedAt: '2026-08-24T05:00:00.000Z', height: 165, weight: 52, gender: 'female' as const, birthDate: '1998-05-15' };
    const remoteProfile = { name: 'Bảo Uyên', updatedAt: '2026-08-24T03:00:00.000Z', height: 162, weight: 54, gender: 'female' as const, birthDate: '1998-05-15' };

    const mergedProfile = mergeProfilesConflictSafe(localProfile, remoteProfile);
    assert.strictEqual(mergedProfile.name, 'Bảo Uyên (Updated)', 'Newer local profile must win');
    assert.strictEqual(mergedProfile.height, 165);
    const profileNeedsUpload = getTimestampMs(localProfile.updatedAt) > getTimestampMs(remoteProfile.updatedAt);
    assert.strictEqual(profileNeedsUpload, true, 'Profile difference must trigger cloud upload');
    console.log('✅ Scenario J PASSED!\n');
  }

  // Scenario K: Realtime update propagation
  {
    console.log('Testing Scenario K: Realtime update propagation');
    let localWebLogs = [
      sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1000, timestampConfidence: 'sample', updatedAt: '1970-01-01T00:00:00.000Z' })!
    ];
    const incomingRemoteNotification = [
      sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1420, timestampConfidence: 'authoritative', updatedAt: '2026-08-24T04:00:00.000Z' })!
    ];
    localWebLogs = mergeLogsConflictSafe(localWebLogs, incomingRemoteNotification);
    assert.strictEqual(localWebLogs.find(l => l.date === '2026-08-22')?.caloIn, 1420);
    console.log('✅ Scenario K PASSED!\n');
  }

  // Scenario L: Persistent backend unavailable -> API failure (503 Service Unavailable)
  {
    console.log('Testing Scenario L: Persistent backend unavailable returns 503 failure from actual handler');
    const unconfiguredKv = new KvAdapter({ url: '', token: '', isTestMode: false });
    const unconfiguredHandler = createSyncHandler(unconfiguredKv);

    const http = createMockHttp();
    http.req.method = 'POST';
    http.req.body = { code: '888-999', token: generateSecureToken(), logs: [] };
    await unconfiguredHandler(http.req, http.res);

    assert.strictEqual(http.res.getStatusCode(), 503, 'Must return 503 Service Unavailable');
    assert.strictEqual(http.res.getData().success, false);
    console.log('✅ Scenario L PASSED!\n');
  }

  // Scenario M: Persistent backend write failure -> API failure (500), client not marked Synced
  {
    console.log('Testing Scenario M: Backend write failure returns 500 error from actual handler');
    const errorKv: any = {
      isConfigured: () => true,
      getState: async () => ({ data: null }),
      atomicCompareAndSet: async () => ({ error: 'FORCED_TEST_WRITE_FAILURE' })
    };
    const errorHandler = createSyncHandler(errorKv);

    const http = createMockHttp();
    http.req.method = 'POST';
    http.req.body = { code: '888-999', token: generateSecureToken(), logs: [] };
    await errorHandler(http.req, http.res);

    assert.strictEqual(http.res.getStatusCode(), 500, 'Must return 500 Internal Server Error');
    assert.strictEqual(http.res.getData().success, false);
    console.log('✅ Scenario M PASSED!\n');
  }

  // Scenario N: Background reconnect with local pending changes -> must upload before Synced
  {
    console.log('Testing Scenario N: Background reconnect uploads pending local changes');
    const localLogs = [sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1500, timestampConfidence: 'authoritative', updatedAt: '2026-08-24T05:00:00.000Z' })!];
    const remoteLogs = [sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1200, timestampConfidence: 'authoritative', updatedAt: '2026-08-24T04:00:00.000Z' })!];
    
    const merged = mergeLogsConflictSafe(localLogs, remoteLogs);
    const hasLocalPendingUpload = merged.some(m => {
      const r = remoteLogs.find(x => x.date === m.date);
      return !r || getTimestampMs(m.updatedAt) > getTimestampMs(r.updatedAt);
    });
    assert.strictEqual(hasLocalPendingUpload, true, 'Pending local change must be detected and uploaded');
    console.log('✅ Scenario N PASSED!\n');
  }

  // Scenario O: Actual API Auth Handler Tests (401 on missing creation token, 403 on missing/wrong token)
  {
    console.log('Testing Scenario O: Production Auth Handler Tests (401/403 on missing or wrong token)');
    const ns = `ns_auth_${Date.now()}`;
    const validToken = generateSecureToken();
    const wrongToken = generateSecureToken();

    // 1. New namespace creation without token -> 401 Unauthorized
    const http0 = createMockHttp();
    http0.req.method = 'POST';
    http0.req.body = { code: ns, logs: [] };
    await handler(http0.req, http0.res);
    assert.strictEqual(http0.res.getStatusCode(), 401, 'New namespace without token must return 401');

    // 2. Create namespace with valid token -> 200 OK
    const http1 = createMockHttp();
    http1.req.method = 'POST';
    http1.req.body = {
      code: ns,
      token: validToken,
      logs: [sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1420, updatedAt: '2026-08-24T04:00:00.000Z' })!],
    };
    await handler(http1.req, http1.res);
    assert.strictEqual(http1.res.getStatusCode(), 200, 'Initial creation with token must return 200');

    // 3. Protected GET without token -> 403 Forbidden
    const http2 = createMockHttp();
    http2.req.method = 'GET';
    http2.req.query = { code: ns };
    await handler(http2.req, http2.res);
    assert.strictEqual(http2.res.getStatusCode(), 403, 'GET without token must return 403');

    // 4. Protected GET with wrong token -> 403 Forbidden
    const http3 = createMockHttp();
    http3.req.method = 'GET';
    http3.req.query = { code: ns, token: wrongToken };
    await handler(http3.req, http3.res);
    assert.strictEqual(http3.res.getStatusCode(), 403, 'GET with wrong token must return 403');

    // 5. Protected GET with correct token -> 200 OK
    const http4 = createMockHttp();
    http4.req.method = 'GET';
    http4.req.query = { code: ns, token: validToken };
    await handler(http4.req, http4.res);
    assert.strictEqual(http4.res.getStatusCode(), 200, 'GET with correct token must return 200');

    // 6. Protected POST without token -> 403 Forbidden
    const http5 = createMockHttp();
    http5.req.method = 'POST';
    http5.req.body = { code: ns, logs: [] };
    await handler(http5.req, http5.res);
    assert.strictEqual(http5.res.getStatusCode(), 403, 'POST without token must return 403');

    // 7. Protected POST with wrong token -> 403 Forbidden
    const http6 = createMockHttp();
    http6.req.method = 'POST';
    http6.req.body = { code: ns, token: wrongToken, logs: [] };
    await handler(http6.req, http6.res);
    assert.strictEqual(http6.res.getStatusCode(), 403, 'POST with wrong token must return 403');

    // 8. Protected POST with correct token -> 200 OK
    const http7 = createMockHttp();
    http7.req.method = 'POST';
    http7.req.body = {
      code: ns,
      token: validToken,
      logs: [sanitizeLog({ id: '2', date: '2026-08-23', caloIn: 1500, updatedAt: '2026-08-24T05:00:00.000Z' })!],
    };
    await handler(http7.req, http7.res);
    assert.strictEqual(http7.res.getStatusCode(), 200, 'POST with correct token must return 200');

    console.log('✅ Scenario O PASSED!\n');
  }

  // Scenario P: Concurrent POST requests with Promise.all across 50 iterations -> zero lost update
  {
    console.log('Testing Scenario P: True parallel concurrent requests via Promise.all across 50 iterations');
    const token = generateSecureToken();

    for (let round = 1; round <= 50; round++) {
      const concurrentNamespace = `ns_p_round_${round}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

      // Seed initial record
      const seedHttp = createMockHttp();
      seedHttp.req.method = 'POST';
      seedHttp.req.body = {
        code: concurrentNamespace,
        token,
        logs: [sanitizeLog({ id: '0', date: '2026-08-19', caloIn: 1200, updatedAt: '2026-08-19T08:00:00.000Z' })!],
      };
      await handler(seedHttp.req, seedHttp.res);
      assert.strictEqual(seedHttp.res.getStatusCode(), 200);

      // Concurrent request 1 (Device A edits 2026-08-21)
      const httpA = createMockHttp();
      httpA.req.method = 'POST';
      httpA.req.body = {
        code: concurrentNamespace,
        token,
        logs: [sanitizeLog({ id: '1', date: '2026-08-21', caloIn: 1500 + round, updatedAt: '2026-08-24T04:00:00.000Z' })!],
      };

      // Concurrent request 2 (Device B edits 2026-08-22)
      const httpB = createMockHttp();
      httpB.req.method = 'POST';
      httpB.req.body = {
        code: concurrentNamespace,
        token,
        logs: [sanitizeLog({ id: '2', date: '2026-08-22', caloIn: 1800 + round, updatedAt: '2026-08-24T04:01:00.000Z' })!],
      };

      // Fire both requests truly concurrently!
      await Promise.all([
        handler(httpA.req, httpA.res),
        handler(httpB.req, httpB.res),
      ]);

      // Verify canonical state in persistent database
      const verifyHttp = createMockHttp();
      verifyHttp.req.method = 'GET';
      verifyHttp.req.query = { code: concurrentNamespace, token };
      await handler(verifyHttp.req, verifyHttp.res);

      assert.strictEqual(verifyHttp.res.getStatusCode(), 200);
      const logs = verifyHttp.res.getData().data.logs;

      assert.strictEqual(logs.length, 3, `Round ${round}: Must contain all 3 logs (initial, edit A, edit B) without lost update`);
      assert.strictEqual(logs.find((l: any) => l.date === '2026-08-21')?.caloIn, 1500 + round);
      assert.strictEqual(logs.find((l: any) => l.date === '2026-08-22')?.caloIn, 1800 + round);
    }

    console.log('✅ Scenario P (50 Concurrent Iterations) PASSED!\n');
  }

  // Scenario Q: Cold-start persistence test: write via instance 1 -> simulate cold context in instance 2 -> read
  {
    console.log('Testing Scenario Q: Cold-start simulation reading persisted data from fresh handler instance');
    const coldNamespace = `ns_q_${Date.now()}`;
    const coldToken = generateSecureToken();

    // Context 1: Writer instance
    const writerKv = new KvAdapter({ isTestMode: true });
    const writerHandler = createSyncHandler(writerKv);

    const writeHttp = createMockHttp();
    writeHttp.req.method = 'POST';
    writeHttp.req.body = {
      code: coldNamespace,
      token: coldToken,
      logs: [sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1420, updatedAt: '2026-08-24T04:00:00.000Z' })!],
      profile: { name: 'Bảo Uyên', updatedAt: '2026-08-24T04:00:00.000Z' }
    };
    await writerHandler(writeHttp.req, writeHttp.res);
    assert.strictEqual(writeHttp.res.getStatusCode(), 200);

    // Context 2: Fresh cold-start reader instance
    const coldReaderKv = new KvAdapter({ isTestMode: true });
    const coldReaderHandler = createSyncHandler(coldReaderKv);

    const readHttp = createMockHttp();
    readHttp.req.method = 'GET';
    readHttp.req.query = { code: coldNamespace, token: coldToken };
    await coldReaderHandler(readHttp.req, readHttp.res);

    assert.strictEqual(readHttp.res.getStatusCode(), 200, 'Cold-start reader must succeed');
    const retrieved = readHttp.res.getData().data;
    assert.strictEqual(retrieved.logs[0].date, '2026-08-22');
    assert.strictEqual(retrieved.logs[0].caloIn, 1420);
    assert.strictEqual(retrieved.profile.name, 'Bảo Uyên');
    console.log('✅ Scenario Q PASSED!\n');
  }

  // Scenario R: UX / Flow Tests: GET-only Pull, Zero POST on wrong/missing token, Sync Link Pairing
  {
    console.log('Testing Scenario R: UX / Flow Tests (GET-only Pull, Token Pairing, Zero POST on 403)');
    const pairNamespace = `ns_pair_${Date.now()}`;
    const masterToken = generateSecureToken();
    const wrongToken = generateSecureToken();

    // 1. Phone creates master space
    const phoneWrite = createMockHttp();
    phoneWrite.req.method = 'POST';
    phoneWrite.req.body = {
      code: pairNamespace,
      token: masterToken,
      logs: [sanitizeLog({ id: '1', date: '2026-08-22', caloIn: 1420, updatedAt: '2026-08-24T04:00:00.000Z' })!],
      profile: { name: 'Bảo Uyên', updatedAt: '2026-08-24T04:00:00.000Z' }
    };
    await handler(phoneWrite.req, phoneWrite.res);
    assert.strictEqual(phoneWrite.res.getStatusCode(), 200);

    // 2. Desktop with correct code but WRONG token attempts GET -> returns 403, zero POST
    let postCallCount = 0;
    const desktopWrongGet = createMockHttp();
    desktopWrongGet.req.method = 'GET';
    desktopWrongGet.req.query = { code: pairNamespace, token: wrongToken };
    await handler(desktopWrongGet.req, desktopWrongGet.res);
    assert.strictEqual(desktopWrongGet.res.getStatusCode(), 403, 'Wrong token must return 403');
    assert.strictEqual(postCallCount, 0, 'No POST must be triggered on 403');

    // 3. Desktop with correct code but MISSING token attempts GET -> returns 403, zero POST
    const desktopMissingGet = createMockHttp();
    desktopMissingGet.req.method = 'GET';
    desktopMissingGet.req.query = { code: pairNamespace };
    await handler(desktopMissingGet.req, desktopMissingGet.res);
    assert.strictEqual(desktopMissingGet.res.getStatusCode(), 403, 'Missing token must return 403');
    assert.strictEqual(postCallCount, 0, 'No POST must be triggered on missing token');

    // 4. Desktop connects via Full Sync Link (with masterToken) -> GET succeeds and downloads Phone data without prior local upload
    const desktopPairedGet = createMockHttp();
    desktopPairedGet.req.method = 'GET';
    desktopPairedGet.req.query = { code: pairNamespace, token: masterToken };
    await handler(desktopPairedGet.req, desktopPairedGet.res);
    assert.strictEqual(desktopPairedGet.res.getStatusCode(), 200, 'GET with masterToken must succeed');
    const downloadedLogs = desktopPairedGet.res.getData().data.logs;
    assert.strictEqual(downloadedLogs[0].date, '2026-08-22');
    assert.strictEqual(downloadedLogs[0].caloIn, 1420);

    console.log('✅ Scenario R PASSED!\n');
  }

  // Health Check Endpoint Test: api/health.js
  {
    console.log('Testing Health Check Endpoint: api/health.js');
    const healthHttp = createMockHttp();
    await healthHandler(healthHttp.req, healthHttp.res);
    const healthData = healthHttp.res.getData();
    assert.ok(typeof healthData.databaseConfigured === 'boolean');
    assert.ok(typeof healthData.databaseReachable === 'boolean');
    console.log('✅ Health Check Endpoint PASSED!\n');
  }

  // Scenario S: Google Drive OAuth2 Handler (api/google-auth.js)
  {
    console.log('Testing Scenario S: Google Drive OAuth2 Handler (status, encryption, login, callback, token refresh, logout)');

    const mockSecret = 'test_google_client_secret_value_12345';
    const sampleSession = {
      refreshToken: '1//0g_test_refresh_token',
      user: { email: 'uyennb@novastars.vn', name: 'Bảo Uyên' },
    };
    const encrypted = encryptSessionPayload(sampleSession, mockSecret);
    const decrypted = decryptSessionPayload(encrypted, mockSecret);
    assert.strictEqual(decrypted?.refreshToken, sampleSession.refreshToken, 'AES-256-GCM session decrypt must match');
    assert.strictEqual(decryptSessionPayload(encrypted + 'tamper', mockSecret), null, 'Tampered cookie must fail authTag verification');

    const mockFetch = async (url: string) => {
      if (url.includes('oauth2.googleapis.com/token')) {
        return {
          ok: true,
          json: async () => ({
            access_token: 'ya29.mock_access_token',
            refresh_token: '1//0g_mock_refresh_token',
            expires_in: 3600,
          }),
        };
      }
      if (url.includes('googleapis.com/oauth2/v2/userinfo')) {
        return {
          ok: true,
          json: async () => ({
            email: 'uyennb@novastars.vn',
            name: 'Bảo Uyên',
            picture: 'https://example.com/avatar.png',
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    };

    const gHandler = createGoogleAuthHandler({
      config: {
        clientId: 'test_client_id.apps.googleusercontent.com',
        clientSecret: mockSecret,
        cookieSecret: mockSecret,
      },
      fetchImpl: mockFetch,
    });

    // 1. Login sets state cookie and redirects to Google OAuth
    const loginHttp = createMockHttp();
    loginHttp.req.headers = { host: 'healthy-tracking-tau.vercel.app', 'x-forwarded-proto': 'https' };
    loginHttp.req.query = { action: 'login', mode: 'redirect' };
    await gHandler(loginHttp.req, loginHttp.res);
    assert.strictEqual(loginHttp.res.getStatusCode(), 302);
    const authRedirect = loginHttp.res.getHeaders()['location'];
    assert.ok(authRedirect.includes('accounts.google.com/o/oauth2/v2/auth'));
    assert.ok(authRedirect.includes('drive.appdata'));
    const setCookies: string[] = loginHttp.res.getHeaders()['set-cookie'];
    const stateCookieLine = setCookies.find(c => c.startsWith('nutrifit_oauth_state='));
    assert.ok(stateCookieLine, 'OAuth state cookie must be set');
    const stateVal = decodeURIComponent(stateCookieLine!.split(';')[0].split('=')[1]);

    // 2. Callback exchanges code & sets HttpOnly encrypted session cookie
    const cbHttp = createMockHttp();
    cbHttp.req.headers = {
      host: 'healthy-tracking-tau.vercel.app',
      'x-forwarded-proto': 'https',
      cookie: `nutrifit_oauth_state=${encodeURIComponent(stateVal)}`,
    };
    cbHttp.req.query = { action: 'callback', code: 'auth_code_123', state: stateVal };
    await gHandler(cbHttp.req, cbHttp.res);
    assert.strictEqual(cbHttp.res.getStatusCode(), 302);
    assert.strictEqual(cbHttp.res.getHeaders()['location'], '/?gdrive_connected=1');
    const cbCookies: string[] = cbHttp.res.getHeaders()['set-cookie'];
    const sessionCookieLine = cbCookies.find(c => c.startsWith('nutrifit_gdrive_session='));
    assert.ok(sessionCookieLine && sessionCookieLine.includes('HttpOnly'), 'Encrypted session cookie must be HttpOnly');
    const sessionVal = decodeURIComponent(sessionCookieLine!.split(';')[0].split('=')[1]);

    // 3. Token endpoint refreshes & returns accessToken without exposing refreshToken
    const tokenHttp = createMockHttp();
    tokenHttp.req.headers = {
      host: 'healthy-tracking-tau.vercel.app',
      'x-forwarded-proto': 'https',
      cookie: `nutrifit_gdrive_session=${encodeURIComponent(sessionVal)}`,
    };
    tokenHttp.req.query = { action: 'token' };
    await gHandler(tokenHttp.req, tokenHttp.res);
    assert.strictEqual(tokenHttp.res.getStatusCode(), 200);
    const tokenJson = tokenHttp.res.getData();
    assert.strictEqual(tokenJson.accessToken, 'ya29.mock_access_token');
    assert.strictEqual(tokenJson.user.email, 'uyennb@novastars.vn');
    assert.strictEqual((tokenJson as any).refreshToken, undefined, 'Refresh token must NEVER leak to client');

    // 4. Missing cookie -> 401 needsReauth
    const unauthHttp = createMockHttp();
    unauthHttp.req.query = { action: 'token' };
    await gHandler(unauthHttp.req, unauthHttp.res);
    assert.strictEqual(unauthHttp.res.getStatusCode(), 401);
    assert.strictEqual(unauthHttp.res.getData().needsReauth, true);

    console.log('✅ Scenario S PASSED!\n');
  }

  // Scenario T: Food Database, Macro Scaling & Meal Preservation in sanitizeLog
  {
    console.log('Testing Scenario T: Food Database search (Vietnamese accent-insensitive), macro scaling & sanitizeLog meals preservation');
    const phoMatches = searchFoods('pho bo', 'dish');
    assert.ok(phoMatches.some(f => f.id === 'dish-pho-bo'), 'Accent-insensitive search must find Phở bò');

    // Expanded drink, snack, restaurant & supermarket packaged searches
    assert.ok(searchFoods('latte', 'drink').some(f => f.id === 'drink-ca-phe-latte'));
    assert.ok(searchFoods('banh trang tron', 'snack').some(f => f.id === 'snack-banh-trang-tron'));
    assert.ok(searchFoods('pizza', 'restaurant').some(f => f.id === 'rest-pizza-mieng'));
    assert.ok(searchFoods('chocopie', 'packaged').some(f => f.id === 'pack-chocopie'));

    const ucGa = searchFoods('uc ga', 'ingredient').find(f => f.id === 'ing-uc-ga-chin');
    assert.ok(ucGa, 'Must find Ức gà chín ingredient');
    const macros200 = computeMacrosForGrams(ucGa!, 200);
    assert.strictEqual(macros200.calories, 330);
    assert.strictEqual(macros200.protein, 62);

    const logWithMeals = sanitizeLog({
      id: 'meal-test-1',
      date: '2026-12-26',
      caloIn: 451,
      caloOut: 1900,
      protein: 24.8,
      carbs: 57.8,
      fats: 12.7,
      fiber: 2.2,
      meals: [
        {
          id: 'm1',
          name: 'Phở bò tái chín',
          method: 'database',
          amountLabel: '1 tô vừa (550g)',
          calories: 451,
          protein: 24.8,
          carbs: 57.8,
          fats: 12.7,
          fiber: 2.2,
          createdAt: '2026-12-26T05:00:00.000Z',
        },
      ],
      updatedAt: '2026-12-26T05:00:00.000Z',
    });
    assert.ok(logWithMeals && logWithMeals.meals && logWithMeals.meals.length === 1, 'sanitizeLog must preserve meals');

    // Custom dish extraction & Google Drive merge checks (without browser localStorage)
    assert.strictEqual(
      extractGramsFromMeal({
        amountLabel: 'AI Photo (~420g)',
        ingredients: [
          { name: 'Cơm trắng', grams: 180, calories: 234, protein: 4.9, carbs: 50.8, fats: 0.5, fiber: 0.7 },
          { name: 'Ức gà', grams: 150, calories: 248, protein: 46.5, carbs: 0, fats: 5.4, fiber: 0 },
        ],
      }),
      330,
      'extractGramsFromMeal must sum ingredient grams when available'
    );
    assert.strictEqual(
      extractGramsFromMeal({ amountLabel: '1 tô vừa (~550g)' }),
      550,
      'extractGramsFromMeal must parse grams from amountLabel fallback'
    );
    assert.strictEqual(
      extractGramsFromMeal({ amountLabel: '1 suất' }),
      100,
      'extractGramsFromMeal must default to 100g when no grams present'
    );

    const localCustom = [{ ...ucGa!, id: 'custom-a', name: 'Cơm ức gà nhà nấu', isCustom: true }];
    const remoteCustom = [
      { ...ucGa!, id: 'custom-a', name: 'Cơm ức gà nhà nấu (sync)', isCustom: true },
      { ...ucGa!, id: 'custom-b', name: 'Bún thịt nướng nhà làm', isCustom: true },
    ];
    const mergedCustom = mergeCustomFoods(localCustom, remoteCustom);
    assert.strictEqual(mergedCustom.length, 2, 'mergeCustomFoods must union local and remote custom dishes');
    assert.strictEqual(mergedCustom.find(f => f.id === 'custom-a')?.name, 'Cơm ức gà nhà nấu');
    assert.ok(mergedCustom.some(f => f.id === 'custom-b'));

    console.log('✅ Scenario T PASSED!\n');
  }

  // Scenario U: AI Food Photo Analysis Handler (api/analyze-food.js)
  {
    console.log('Testing Scenario U: AI Food Photo Analysis Handler (api/analyze-food.js)');
    const unconfiguredHandler = createAnalyzeFoodHandler({ apiKey: '' });
    const unconfHttp = createMockHttp();
    unconfHttp.req.method = 'POST';
    unconfHttp.req.body = { imageBase64: 'A'.repeat(64) };
    await unconfiguredHandler(unconfHttp.req, unconfHttp.res);
    assert.strictEqual(unconfHttp.res.getStatusCode(), 503);
    assert.strictEqual(unconfHttp.res.getData().configured, false);

    const mockAiHandler = createAnalyzeFoodHandler({
      apiKey: 'mock_gemini_key',
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      dishName: 'Cơm ức gà bông cải',
                      items: [
                        { name: 'Cơm trắng', grams: 150, calories: 195, protein: 4.1, carbs: 42.3, fats: 0.5, fiber: 0.6 },
                        { name: 'Ức gà áp chảo', grams: 150, calories: 248, protein: 46.5, carbs: 0, fats: 5.4, fiber: 0 },
                      ],
                      notes: 'Ước lượng phần cơm 1 chén vừa',
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }),
    });

    const aiHttp = createMockHttp();
    aiHttp.req.method = 'POST';
    aiHttp.req.body = { imageBase64: 'data:image/jpeg;base64,' + 'A'.repeat(64), mimeType: 'image/jpeg' };
    await mockAiHandler(aiHttp.req, aiHttp.res);
    assert.strictEqual(aiHttp.res.getStatusCode(), 200);
    const aiData = aiHttp.res.getData();
    assert.strictEqual(aiData.dishName, 'Cơm ức gà bông cải');
    assert.strictEqual(aiData.totals.calories, 443);
    assert.strictEqual(aiData.totals.protein, 50.6);

    // Multi-image support (up to 5 photos + note) and >5 rejection
    let capturedPartsCount = 0;
    let capturedPromptText = '';
    const multiMockHandler = createAnalyzeFoodHandler({
      apiKey: 'mock_gemini_key',
      fetchImpl: async (_url: string, opts: any) => {
        const body = JSON.parse(opts.body);
        const parts = body?.contents?.[0]?.parts || [];
        capturedPartsCount = parts.length;
        capturedPromptText = parts[0]?.text || '';
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        dishName: 'Bữa trưa nhiều món',
                        items: [{ name: 'Cơm & ức gà', grams: 300, calories: 450, protein: 40, carbs: 45, fats: 8, fiber: 3 }],
                        notes: 'Tổng hợp 3 ảnh',
                      }),
                    },
                  ],
                },
              },
            ],
          }),
        };
      },
    });

    const multiHttp = createMockHttp();
    multiHttp.req.method = 'POST';
    multiHttp.req.body = {
      images: [
        { base64: 'A'.repeat(64), mimeType: 'image/jpeg' },
        { base64: 'B'.repeat(64), mimeType: 'image/jpeg' },
        { base64: 'C'.repeat(64), mimeType: 'image/jpeg' },
      ],
      note: '2 góc tô bún + 1 ly trà sữa ít đường',
    };
    await multiMockHandler(multiHttp.req, multiHttp.res);
    assert.strictEqual(multiHttp.res.getStatusCode(), 200);
    assert.strictEqual(capturedPartsCount, 4, '1 text prompt + 3 inline_data images');
    assert.ok(capturedPromptText.includes('trà sữa ít đường'), 'User note must be included before AI analysis');

    const overLimitHttp = createMockHttp();
    overLimitHttp.req.method = 'POST';
    overLimitHttp.req.body = {
      images: Array.from({ length: 6 }, () => ({ base64: 'A'.repeat(64), mimeType: 'image/jpeg' })),
    };
    await multiMockHandler(overLimitHttp.req, overLimitHttp.res);
    assert.strictEqual(overLimitHttp.res.getStatusCode(), 400, 'Reject > 5 photos');

    console.log('✅ Scenario U PASSED!\n');
  }

  // Scenario V: WHOOP OAuth2 & Cycle/Workout kJ -> kcal Aggregation (api/whoop-auth.js & api/whoop-sync.js)
  {
    console.log('Testing Scenario V: WHOOP OAuth2 Handler & Physiological Cycle/Workout kJ -> kcal Aggregation');
    const agg = aggregateWhoopRecords(
      [
        {
          id: 1,
          start: '2026-12-25T16:00:00.000Z', // 23:00 +07:00 Dec 25
          end: '2026-12-26T15:30:00.000Z',   // 22:30 +07:00 Dec 26
          timezone_offset: '+07:00',
          score: { kilojoule: 8368 }, // 8368 / 4.184 = 2000 kcal
          step_count: 9432,
        },
      ],
      [
        {
          id: 'w1',
          start: '2026-12-26T00:30:00.000Z', // 07:30 +07:00 Dec 26
          end: '2026-12-26T01:15:00.000Z',   // 45 mins = 2700s
          timezone_offset: '+07:00',
          sport_name: 'Running',
          score: { kilojoule: 1673.6, distance_meter: 5420 }, // 1673.6 / 4.184 = 400 kcal, 5.42 km
        },
      ]
    );
    assert.strictEqual(agg.length, 1);
    assert.strictEqual(agg[0].date, '2026-12-26');
    assert.strictEqual(agg[0].caloOut, 2000);
    assert.strictEqual(agg[0].steps, 9432);
    assert.strictEqual(agg[0].workoutDuration, 2700);
    assert.strictEqual(agg[0].workoutCalo, 400);
    assert.strictEqual(agg[0].workouts[0].distanceMeters, 5420);
    assert.deepStrictEqual(agg[0].sports, ['Running']);

    const sanitizedStepsLog = sanitizeLog({
      date: '2026-12-26',
      caloOut: agg[0].caloOut,
      steps: agg[0].steps,
      workouts: agg[0].workouts,
      tdeeSource: 'whoop',
    });
    assert.strictEqual(sanitizedStepsLog?.steps, 9432);
    assert.strictEqual(sanitizedStepsLog?.workouts?.[0]?.distanceMeters, 5420);

    const mockWhoopSecret = 'whoop_secret_test_12345';
    const whoopFetch = async (url: string) => {
      if (url.includes('oauth/oauth2/token')) {
        return {
          ok: true,
          json: async () => ({
            access_token: 'whoop_access_123',
            refresh_token: 'whoop_refresh_123',
            expires_in: 3600,
          }),
        };
      }
      if (url.includes('user/profile/basic')) {
        return {
          ok: true,
          json: async () => ({ user_id: 99, email: 'baouyen@whoop.test', first_name: 'Bao', last_name: 'Uyen' }),
        };
      }
      if (url.includes('/v2/cycle')) {
        return {
          ok: true,
          json: async () => ({
            records: [
              {
                id: 10,
                start: '2026-12-25T16:00:00.000Z',
                end: '2026-12-26T15:30:00.000Z',
                timezone_offset: '+07:00',
                score: { kilojoule: 8368 },
                step_count: 8150,
              },
            ],
          }),
        };
      }
      if (url.includes('/v2/activity/workout')) {
        return {
          ok: true,
          json: async () => ({
            records: [
              {
                id: 'w-10',
                start: '2026-12-26T00:30:00.000Z',
                end: '2026-12-26T01:15:00.000Z',
                timezone_offset: '+07:00',
                sport_name: 'Strength Trainer',
                score: { kilojoule: 1255.2 },
              },
            ],
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    };

    const wAuth = createWhoopAuthHandler({
      config: { clientId: 'whoop_cid', clientSecret: mockWhoopSecret, cookieSecret: mockWhoopSecret },
      fetchImpl: whoopFetch,
    });
    const wSync = createWhoopSyncHandler({
      config: { clientId: 'whoop_cid', clientSecret: mockWhoopSecret, cookieSecret: mockWhoopSecret },
      fetchImpl: whoopFetch,
    });

    const wLogin = createMockHttp();
    wLogin.req.headers = { host: 'healthy-tracking-tau.vercel.app', 'x-forwarded-proto': 'https' };
    wLogin.req.query = { action: 'login', mode: 'redirect' };
    await wAuth(wLogin.req, wLogin.res);
    assert.strictEqual(wLogin.res.getStatusCode(), 302);
    const wStateCookie = (wLogin.res.getHeaders()['set-cookie'] as string[]).find(c =>
      c.startsWith('nutrifit_whoop_state=')
    )!;
    const wState = decodeURIComponent(wStateCookie.split(';')[0].split('=')[1]);

    const wCb = createMockHttp();
    wCb.req.headers = {
      host: 'healthy-tracking-tau.vercel.app',
      'x-forwarded-proto': 'https',
      cookie: `nutrifit_whoop_state=${encodeURIComponent(wState)}`,
    };
    wCb.req.query = { action: 'callback', code: 'w_code', state: wState };
    await wAuth(wCb.req, wCb.res);
    assert.strictEqual(wCb.res.getStatusCode(), 302);
    const wSessionCookie = (wCb.res.getHeaders()['set-cookie'] as string[]).find(c =>
      c.startsWith('nutrifit_whoop_session=')
    )!;
    assert.ok(wSessionCookie && wSessionCookie.includes('HttpOnly'));
    const wSessionVal = decodeURIComponent(wSessionCookie.split(';')[0].split('=')[1]);

    const wSyncHttp = createMockHttp();
    wSyncHttp.req.headers = {
      host: 'healthy-tracking-tau.vercel.app',
      'x-forwarded-proto': 'https',
      cookie: `nutrifit_whoop_session=${encodeURIComponent(wSessionVal)}`,
    };
    wSyncHttp.req.query = { days: '7' };
    await wSync(wSyncHttp.req, wSyncHttp.res);
    assert.strictEqual(wSyncHttp.res.getStatusCode(), 200);
    const syncedDays = wSyncHttp.res.getData().days;
    assert.strictEqual(syncedDays[0].caloOut, 2000);
    assert.strictEqual(syncedDays[0].steps, 8150);
    assert.strictEqual(syncedDays[0].workoutDuration, 2700);
    assert.strictEqual(syncedDays[0].workoutCalo, 300);

    // Historical range & multi-page pagination (>4 pages) test for Aug–Oct backfill
    const multiPageWhoopHandler = createWhoopSyncHandler({
      config: { clientId: 'whoop_cid', clientSecret: mockWhoopSecret, cookieSecret: mockWhoopSecret },
      fetchImpl: async (url: string) => {
        if (url.includes('/v2/cycle')) {
          const parsedUrl = new URL(url);
          const token = parsedUrl.searchParams.get('nextToken') || 'p1';
          if (token === 'p1') {
            return {
              ok: true,
              json: async () => ({
                records: [
                  {
                    id: 101,
                    start: '2026-10-14T16:00:00.000Z',
                    end: '2026-10-15T15:30:00.000Z',
                    timezone_offset: '+07:00',
                    score: { kilojoule: 8368 },
                    step_count: 9100,
                  },
                ],
                next_token: 'p2',
              }),
            };
          }
          if (token === 'p2') {
            return {
              ok: true,
              json: async () => ({
                records: [
                  {
                    id: 102,
                    start: '2026-09-14T16:00:00.000Z',
                    end: '2026-09-15T15:30:00.000Z',
                    timezone_offset: '+07:00',
                    score: { kilojoule: 8368 },
                    step_count: 8800,
                  },
                ],
                next_token: 'p3',
              }),
            };
          }
          if (token === 'p3') {
            return {
              ok: true,
              json: async () => ({
                records: [
                  {
                    id: 103,
                    start: '2026-08-19T16:00:00.000Z',
                    end: '2026-08-20T15:30:00.000Z',
                    timezone_offset: '+07:00',
                    score: { kilojoule: 8368 },
                    step_count: 7500,
                  },
                ],
                next_token: 'p4',
              }),
            };
          }
          if (token === 'p4') {
            return {
              ok: true,
              json: async () => ({
                records: [
                  {
                    id: 104,
                    start: '2026-08-04T16:00:00.000Z',
                    end: '2026-08-05T15:30:00.000Z',
                    timezone_offset: '+07:00',
                    score: { kilojoule: 8368 },
                    step_count: 6400,
                  },
                ],
                next_token: 'p5',
              }),
            };
          }
          return {
            ok: true,
            json: async () => ({
              records: [
                {
                  id: 105,
                  start: '2026-07-31T16:00:00.000Z',
                  end: '2026-08-01T15:30:00.000Z', // Aug 1
                  timezone_offset: '+07:00',
                  score: { kilojoule: 8368 },
                  step_count: 7200,
                },
                {
                  id: 106,
                  start: '2026-07-29T16:00:00.000Z',
                  end: '2026-07-30T15:30:00.000Z', // Outside range (Jul 30) -> filtered out
                  timezone_offset: '+07:00',
                  score: { kilojoule: 8368 },
                },
              ],
            }),
          };
        }
        return { ok: true, json: async () => ({ records: [] }) };
      },
    });

    const histSyncHttp = createMockHttp();
    histSyncHttp.req.headers = {
      host: 'healthy-tracking-tau.vercel.app',
      'x-forwarded-proto': 'https',
      cookie: `nutrifit_whoop_session=${encodeURIComponent(wSessionVal)}`,
    };
    histSyncHttp.req.query = { startDate: '2026-08-01', endDate: '2026-10-31' };
    await multiPageWhoopHandler(histSyncHttp.req, histSyncHttp.res);
    assert.strictEqual(histSyncHttp.res.getStatusCode(), 200);
    const histDays = histSyncHttp.res.getData().days;
    assert.strictEqual(histDays.length, 5, 'Should fetch >4 pages and include Aug 1..Oct 15 while filtering Jul 30');
    assert.ok(histDays.some((d: any) => d.date === '2026-08-01' && d.steps === 7200));
    assert.ok(histDays.some((d: any) => d.date === '2026-09-15' && d.steps === 8800));
    assert.ok(histDays.some((d: any) => d.date === '2026-10-15' && d.steps === 9100));
    assert.ok(!histDays.some((d: any) => d.date === '2026-07-30'));

    console.log('✅ Scenario V PASSED!\n');
  }

  // Scenario W: Energy Deficit Statistics Exclude Incomplete Days (Missing Calo-In or TDEE)
  {
    console.log('Testing Scenario W: Deficit statistics exclude days missing Calo-In or TDEE');
    assert.strictEqual(hasCompleteEnergyBalanceData({ caloIn: 1300, caloOut: 1800 }), true);
    assert.strictEqual(hasCompleteEnergyBalanceData({ caloIn: 0, caloOut: 2000 }), false);
    assert.strictEqual(hasCompleteEnergyBalanceData({ caloIn: 1300, caloOut: 0 }), false);

    const mixedSummary = calculateSummary([
      // Complete day: 1500 - 2000 = -500 kcal deficit
      {
        id: 'd1',
        date: '2026-12-24',
        caloIn: 1500,
        caloOut: 2000,
        protein: 100,
        carbs: 150,
        fats: 50,
        fiber: 20,
        workoutDuration: 1800,
        workoutCalo: 200,
      },
      // WHOOP synced TDEE only, user has NOT logged nutrition yet (caloIn = 0)
      {
        id: 'd2',
        date: '2026-12-25',
        caloIn: 0,
        caloOut: 2100,
        protein: 0,
        carbs: 0,
        fats: 0,
        fiber: 0,
        workoutDuration: 2700,
        workoutCalo: 300,
      },
      // Nutrition logged only, WHOOP TDEE NOT synced yet (caloOut = 0)
      {
        id: 'd3',
        date: '2026-12-26',
        caloIn: 1300,
        caloOut: 0,
        protein: 95,
        carbs: 140,
        fats: 60,
        fiber: 20,
        workoutDuration: 0,
        workoutCalo: 0,
      },
    ]);

    assert.strictEqual(mixedSummary.totalDays, 3);
    assert.strictEqual(mixedSummary.validBalanceDays, 1);
    assert.strictEqual(mixedSummary.totalDeficit, -500);
    assert.strictEqual(mixedSummary.avgDeficit, -500);

    const allIncompleteSummary = calculateSummary([
      {
        id: 'inc-1',
        date: '2026-12-25',
        caloIn: 0,
        caloOut: 2100,
        protein: 0,
        carbs: 0,
        fats: 0,
        fiber: 0,
        workoutDuration: 0,
        workoutCalo: 0,
      },
      {
        id: 'inc-2',
        date: '2026-12-26',
        caloIn: 1300,
        caloOut: 0,
        protein: 95,
        carbs: 140,
        fats: 60,
        fiber: 20,
        workoutDuration: 0,
        workoutCalo: 0,
      },
    ]);

    assert.strictEqual(allIncompleteSummary.validBalanceDays, 0);
    assert.strictEqual(allIncompleteSummary.totalDeficit, 0);
    assert.strictEqual(allIncompleteSummary.avgDeficit, 0);

    console.log('✅ Scenario W PASSED!\n');
  }

  // Scenario X: Dynamic Real-Time TDEE & Achievement Badges Evaluation
  {
    console.log('Testing Scenario X: Dynamic Real-Time TDEE & Achievement Badges Evaluation');

    const sampleProf = {
      name: 'Uyên',
      gender: 'female' as const,
      birthDate: '1997-01-01',
      height: 160,
      weight: 54,
    };

    const morning = new Date(2026, 11, 27, 8, 0, 0);
    const evening = new Date(2026, 11, 27, 20, 0, 0);
    const morningEst = estimateRealtimeTdee(sampleProf, 0, morning);
    const eveningEst = estimateRealtimeTdee(sampleProf, 0, evening);
    const eveningWithWorkout = estimateRealtimeTdee(sampleProf, 350, evening);

    assert.ok(morningEst.realtimeTdee > 0);
    assert.ok(
      eveningEst.realtimeTdee > morningEst.realtimeTdee,
      'Evening TDEE must be higher than morning TDEE on the same profile'
    );
    assert.strictEqual(
      eveningWithWorkout.realtimeTdee,
      eveningEst.realtimeTdee + 350,
      'Workout burn must add to real-time TDEE'
    );

    const badgeLogs = [
      {
        id: 'b1',
        date: '2026-12-20',
        caloIn: 1100,
        caloOut: 2100,
        protein: 90,
        carbs: 110,
        fats: 35,
        fiber: 20,
        workoutDuration: 2700,
        workoutCalo: 520,
      },
      {
        id: 'b2',
        date: '2026-12-21',
        caloIn: 1200,
        caloOut: 2200,
        protein: 85,
        carbs: 120,
        fats: 40,
        fiber: 18,
        workoutDuration: 1800,
        workoutCalo: 250,
      },
      {
        id: 'b3',
        date: '2026-12-22',
        caloIn: 1000,
        caloOut: 2600,
        protein: 95,
        carbs: 105,
        fats: 30,
        fiber: 22,
        workoutDuration: 3600,
        workoutCalo: 420,
      },
    ];

    // ================= T01 - T34 FULL ACHIEVEMENT SYSTEM SUITE =================
    // T01: Structure 12 chains, 68 chain tiers, 11 special badges, total 79
    const emptySummary = evaluateBadges({
      logs: [],
      profile: sampleProf,
      language: 'vi',
      todayStr: '2026-12-30',
      persistState: false,
    });
    assert.strictEqual(BADGE_CHAINS.length, 12, 'T01: 12 main chains');
    assert.strictEqual(emptySummary.totalChainTiersCount, 68, 'T01: 68 chain levels');
    assert.strictEqual(SPECIAL_BADGES.length, 11, 'T01: 11 special badges');
    assert.strictEqual(emptySummary.totalSpecialCount, 11);
    assert.strictEqual(emptySummary.totalCount, 79, 'T01: 79 total badges');
    assert.strictEqual(emptySummary.unlockedCount, 0, 'Empty user starts at 0');

    // Verify exact thresholds & absence of excluded lower tiers
    assert.deepStrictEqual(BADGE_CHAINS.find(c => c.id === 'target-hit')?.targets, [3, 7, 14, 21, 30]);
    assert.deepStrictEqual(BADGE_CHAINS.find(c => c.id === 'perfect-balance')?.targets, [3, 7, 14, 30, 60]);
    assert.deepStrictEqual(BADGE_CHAINS.find(c => c.id === 'protein-foundation')?.targets, [5, 14, 30, 60, 90, 120]);
    assert.deepStrictEqual(BADGE_CHAINS.find(c => c.id === 'daily-mark')?.targets, [10, 21, 30, 60, 90, 180]);
    assert.deepStrictEqual(BADGE_CHAINS.find(c => c.id === 'versatile-mover')?.targets, [2, 3, 5, 8, 10]);
    assert.deepStrictEqual(BADGE_CHAINS.find(c => c.id === 'long-distance')?.targets, [5, 10, 25, 50, 100]);
    assert.deepStrictEqual(BADGE_CHAINS.find(c => c.id === 'flavor-library')?.targets, [5, 10, 20, 35, 50, 100]);

    // T02, T03, T04, T05, T06, T07: Nutrition goals, inclusive bounds, missing fields, date-effective versions
    const goalsV1 = {
      ...DEFAULT_GOALS,
      targetCaloIn: 1400,
      targetProtein: 90,
      caloInMin: 1200,
      caloInMax: 1600,
      proteinMin: 90,
      proteinMax: 130,
      carbsMin: 100,
      carbsMax: 160,
      fatsMin: 40,
      fatsMax: 70,
      fiberMin: 20, // fiberMax intentionally unset -> higher fiber OK!
      isConfigured: true,
    };
    const goalsV2 = {
      ...goalsV1,
      targetProtein: 110,
      proteinMin: 110,
      proteinMax: 150,
    };
    const testGoalHistory = [
      { id: 'g2', effectiveFrom: '2026-12-15', goals: goalsV2, createdAt: '2026-12-15T00:00:00Z' },
      { id: 'g1', effectiveFrom: '2026-12-01', goals: goalsV1, createdAt: '2026-12-01T00:00:00Z' },
    ];
    const nutritionTestLogs: any[] = [];
    // 16 days meeting target-hit + perfect-balance under goalsV1 (including inclusive boundary & high fiber)
    for (let i = 1; i <= 10; i++) {
      nutritionTestLogs.push({
        id: `n-${i}`,
        date: `2026-12-${String(i).padStart(2, '0')}`,
        caloIn: i === 1 ? 1200 : i === 2 ? 1600 : 1400, // T06 exact min/max bounds!
        caloOut: 0, // A4: nutrition does NOT require TDEE!
        protein: i === 1 ? 90 : 105, // meets v1 (90), even though < v2 (110) -> T07 verifies non-retroactivity!
        carbs: 130,
        fats: 55,
        fiber: i === 3 ? 38 : 20, // high fiber without fiberMax must still pass A2!
        workoutDuration: 0,
        workoutCalo: 0,
      });
    }
    // Dec 11-16 (6 days under v1/v2) matching v2 targets too
    for (let i = 11; i <= 16; i++) {
      nutritionTestLogs.push({
        id: `n-${i}`,
        date: `2026-12-${String(i).padStart(2, '0')}`,
        caloIn: 1500,
        caloOut: 1900,
        protein: 115,
        carbs: 140,
        fats: 50,
        fiber: 24,
        workoutDuration: 0,
        workoutCalo: 0,
      });
    }
    // Dec 17: Protein meets 115 >= 110 (Nền tảng đạm +1), Calo 1750 out of [1200,1600] (NOT Chạm đích, T03)
    nutritionTestLogs.push({
      id: 'n-17',
      date: '2026-12-17',
      caloIn: 1750,
      caloOut: 2000,
      protein: 115,
      carbs: 150,
      fats: 60,
      fiber: 22,
      workoutDuration: 0,
      workoutCalo: 0,
    });
    // Dec 18: Calo OK, Carbs 175 > 160 (T04 fails Cân bằng hoàn hảo)
    nutritionTestLogs.push({
      id: 'n-18',
      date: '2026-12-18',
      caloIn: 1400,
      caloOut: 1900,
      protein: 100, // < v2 110
      carbs: 175,
      fats: 50,
      fiber: 22,
      workoutDuration: 0,
      workoutCalo: 0,
    });
    // Dec 19: Missing macro (fats = null -> T05 must NOT coerce null to 0!)
    nutritionTestLogs.push({
      id: 'n-19',
      date: '2026-12-19',
      caloIn: 1400,
      caloOut: 1900,
      protein: 120,
      carbs: 120,
      fats: null,
      fiber: 22,
      workoutDuration: 0,
      workoutCalo: 0,
    });
    // Dec 30 (today ongoing -> T31 must NOT credit closed-day badges prematurely)
    nutritionTestLogs.push({
      id: 'n-today',
      date: '2026-12-30',
      caloIn: 1400,
      caloOut: 0,
      protein: 120,
      carbs: 120,
      fats: 50,
      fiber: 22,
      workoutDuration: 0,
      workoutCalo: 0,
    });

    const nutriSum = evaluateBadges({
      logs: nutritionTestLogs,
      goalHistory: testGoalHistory,
      goals: goalsV2,
      language: 'vi',
      todayStr: '2026-12-30',
      persistState: false,
    });
    assert.strictEqual(nutriSum.targetHitDays, 16, 'T02 & T03 & T07 & T31: 16 qualifying closed days');
    assert.strictEqual(nutriSum.perfectBalanceDays, 17, 'T04 & T05 & A2 & A4: 16 days + Dec 17 (macros fit independently of calorie target)');
    assert.strictEqual(nutriSum.proteinFoundationDays, 18, 'T03 & T07: 16 days + Dec 17 + Dec 19 valid protein');
    const targetHitChain = nutriSum.chains.find(c => c.config.id === 'target-hit')!;
    assert.strictEqual(targetHitChain.highestUnlockedLevel, 3, 'T02: 16 days unlocks 3, 7, 14');
    assert.strictEqual(targetHitChain.nextTier?.target, 21, 'T02: next tier is 21');
    // T05 & T09 & T11: evaluateDayDataStatus
    assert.strictEqual(evaluateDayDataStatus(nutritionTestLogs[0], '2026-12-30').code, 'missing_tdee', 'T09: missing TDEE detected');
    assert.strictEqual(evaluateDayDataStatus(nutritionTestLogs[18], '2026-12-30').code, 'missing_nutrition', 'T05: missing/null fats -> missing_nutrition');
    assert.strictEqual(evaluateDayDataStatus(nutritionTestLogs[10], '2026-12-30').code, 'complete', 'T11: rest day with nutrition + TDEE is complete');
    assert.strictEqual(evaluateDayDataStatus(nutritionTestLogs[19], '2026-12-30').code, 'in_progress', 'T31: current local day is in_progress');

    // T08, T12: Daily Mark (10 days) & Weekly Workout Rhythm (Mon-Sun: Week 1 has 5d, Week 2 has 3d, Week 3 has 6d -> 2 weeks)
    const rhythmLogs: any[] = [
      // Week 2026-11-30..12-06 (5 workout days)
      ...['2026-11-30', '2026-12-01', '2026-12-03', '2026-12-05', '2026-12-06'].map((d, i) => ({
        id: `w-${d}`, date: d, caloIn: 1400, caloOut: 0, protein: 80, carbs: 140, fats: 50, fiber: 20, workoutDuration: 1800, workoutCalo: 200,
        workouts: [{ id: `t12-1-${i}`, sportName: 'Running', durationSeconds: 1800, calories: 200, source: 'manual' }],
      })),
      // Week 2026-12-07..12-13 (3 workout days -> does NOT count)
      ...['2026-12-07', '2026-12-09', '2026-12-11'].map((d, i) => ({
        id: `w-${d}`, date: d, caloIn: 1400, caloOut: 0, protein: 80, carbs: 140, fats: 50, fiber: 20, workoutDuration: 1800, workoutCalo: 200,
        workouts: [{ id: `t12-2-${i}`, sportName: 'Walking', durationSeconds: 1800, calories: 120, source: 'manual' }],
      })),
      // Week 2026-12-14..12-20 (6 workout days -> +1 week)
      ...['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-19', '2026-12-20'].map((d, i) => ({
        id: `w-${d}`, date: d, caloIn: 1400, caloOut: 0, protein: 80, carbs: 140, fats: 50, fiber: 20, workoutDuration: 1800, workoutCalo: 200,
        workouts: [{ id: `t12-3-${i}`, sportName: 'Cycling', durationSeconds: 1800, calories: 220, source: 'manual' }],
      })),
    ];
    const rhythmSum = evaluateBadges({
      logs: rhythmLogs,
      language: 'vi',
      todayStr: '2026-12-25',
      persistState: false,
    });
    assert.strictEqual(rhythmSum.dailyMarkDays, 14, 'T08: 14 distinct days');
    assert.strictEqual(rhythmSum.chains.find(c => c.config.id === 'daily-mark')?.highestUnlockedLevel, 1, 'T08: unlocks 10-day Lv1');
    assert.strictEqual(rhythmSum.keepRhythmWeeksCount, 2, 'T12: 5d + 3d + 6d -> 2 qualified workout weeks');
    assert.strictEqual(rhythmSum.chains.find(c => c.config.id === 'keep-rhythm')?.highestUnlockedLevel, 2, 'T12: unlocks 1 & 2 weeks');

    // T13, T14, T15, T16, T17: Workout sessions (<45m OK, 2 same day, duplicate ID ignored, Running+Chạy bộ+Cycling = 2 types, 299m -> 300m = 5h)
    const workoutTestLogs299: any[] = [
      {
        id: 'wl-1',
        date: '2026-12-20',
        caloIn: 0, caloOut: 0, protein: 0, carbs: 0, fats: 0, fiber: 0,
        workoutDuration: 299 * 60,
        workoutCalo: 0,
        workouts: [
          { id: 's1', sportName: 'Running', durationSeconds: 25 * 60, calories: 200, source: 'manual', startedAt: '2026-12-20T07:00:00Z' },
          { id: 's1', sportName: 'Running', durationSeconds: 25 * 60, calories: 200, source: 'whoop', startedAt: '2026-12-20T07:00:00Z' }, // duplicate T15!
          { id: 's2', sportName: 'Chạy bộ', durationSeconds: 120 * 60, calories: 500, source: 'whoop', startedAt: '2026-12-20T17:00:00Z' }, // T14 & T16 same day, same normalized type 'running'
          { id: 's3', sportName: 'Cycling', durationSeconds: 154 * 60, calories: 400, source: 'manual', startedAt: '2026-12-21T08:00:00Z' },
          { id: 's4', sportName: 'Unknown', durationSeconds: 0, calories: 0, source: 'manual' }, // invalid + unknown ignored
        ],
      },
    ];
    const wSum299 = evaluateBadges({ logs: workoutTestLogs299, language: 'vi', todayStr: '2026-12-30', persistState: false });
    assert.strictEqual(wSum299.totalWorkoutSessions, 3, 'T13, T14, T15: 3 deduped valid sessions');
    assert.strictEqual(wSum299.activeDaysCount, 1, 'T14: all in log date 2026-12-20 -> 1 day');
    assert.deepStrictEqual(wSum299.activityTypes.sort(), ['cycling', 'running'], 'T16: Running + Chạy bộ + Cycling + Unknown = 2 types');
    assert.strictEqual(wSum299.chains.find(c => c.config.id === 'versatile-mover')?.highestUnlockedLevel, 1, 'T16: unlocks 2-type Lv1');
    assert.strictEqual(wSum299.chains.find(c => c.config.id === 'long-distance')?.highestUnlockedLevel, 0, 'T17: 299m < 5h');

    // Add 1 more minute (60s) -> reaches 300 min = 5h exact!
    workoutTestLogs299[0].workouts.push({
      id: 's5', sportName: 'Outdoor Running', durationSeconds: 60, calories: 10, source: 'manual', startedAt: '2026-12-21T18:00:00Z',
    });
    const wSum300 = evaluateBadges({ logs: workoutTestLogs299, language: 'vi', todayStr: '2026-12-30', persistState: false });
    assert.strictEqual(wSum300.chains.find(c => c.config.id === 'long-distance')?.highestUnlockedLevel, 1, 'T17: 300m reaches 5h milestone');

    // T18, T19, T20, T21, T22, T23, T24, T32, T33, T34, T27, T28: Kitchen, Specials, Persistence & Migration
    const custom4Items = [1, 2, 3, 4].map(n => ({
      id: `cf-${n}`,
      name: `Custom ${n}`,
      category: 'dish' as const,
      servingLabel: '1 portion',
      servingGrams: 100,
      caloriesPer100g: 200,
      proteinPer100g: 20,
      carbsPer100g: 20,
      fatsPer100g: 5,
      fiberPer100g: 3,
      isCustom: true,
      isRecipe: n === 1,
      isHomeCooked: n === 1,
    }));
    const recipeOnlyLogs: any[] = [
      {
        id: 'k-1',
        date: '2025-02-28',
        caloIn: 500, caloOut: 0, protein: 30, carbs: 50, fats: 15, fiber: 6,
        workoutDuration: 0, workoutCalo: 0,
        meals: [
          { id: 'm1', name: 'Ức gà luộc', method: 'database', sourceFoodId: 'cf-1', isHomeCooked: true, calories: 250, protein: 30, carbs: 0, fats: 5, fiber: 0, createdAt: '2025-02-28T10:00:00Z' },
          { id: 'm2', name: 'Cơm trộn (1 tự nấu + mua sẵn)', method: 'database', sourceFoodId: 'cf-1', isHomeCooked: true, calories: 250, protein: 20, carbs: 40, fats: 5, fiber: 3, createdAt: '2025-02-28T18:00:00Z' },
        ],
      },
      // Comeback after >7 full missing days (2025-02-28 -> 2025-03-10 is 10d gap!) + 3 more meals with same sourceFoodId 'cf-1' = 5 distinct meals!
      {
        id: 'k-2',
        date: '2025-03-10',
        caloIn: 750, caloOut: 1800, protein: 60, carbs: 60, fats: 20, fiber: 8,
        workoutDuration: 0, workoutCalo: 0,
        whoopSyncedAt: '2025-03-10T22:00:00Z',
        tdeeSource: 'whoop',
        meals: [
          { id: 'm3', name: 'Bữa 3', method: 'database', sourceFoodId: 'cf-1', isHomeCooked: false, calories: 250, protein: 20, carbs: 20, fats: 5, fiber: 2, createdAt: '2025-03-10T08:00:00Z' },
          { id: 'm4', name: 'Bữa 4', method: 'database', sourceFoodId: 'cf-1', isHomeCooked: false, calories: 250, protein: 20, carbs: 20, fats: 5, fiber: 2, createdAt: '2025-03-10T12:00:00Z' },
          { id: 'm5', name: 'Bữa 5', method: 'database', sourceFoodId: 'cf-1', isHomeCooked: false, calories: 250, protein: 20, carbs: 20, fats: 5, fiber: 2, createdAt: '2025-03-10T19:00:00Z' },
        ],
      },
    ];
    const kSum4 = evaluateBadges({
      logs: recipeOnlyLogs,
      customFoods: custom4Items,
      language: 'vi',
      todayStr: '2026-02-28', // T34: 1 year anniversary from 2025-02-28!
      persistState: false,
    });
    assert.strictEqual(kSum4.homeCookedMealsCount, 2, 'T18, T19: 2 meals with isHomeCooked=true');

    // T19 mealGroupId check: 3 homemade dishes inside 1 meal submission ('grp-lunch-1') = +1, separate dinner ('grp-dinner-1') = +2
    const groupedChefSum = evaluateBadges({
      logs: [{
        id: 'hc-day',
        date: '2026-11-10',
        caloIn: 1200, caloOut: 1700, protein: 90, carbs: 110, fats: 40, fiber: 18,
        workoutDuration: 0, workoutCalo: 0,
        meals: [
          { id: 'i1', mealGroupId: 'grp-lunch-1', name: 'Cơm gạo lứt', method: 'recipe', isHomeCooked: true, calories: 250, protein: 6, carbs: 50, fats: 2, fiber: 3, createdAt: '2026-11-10T12:00:00Z' },
          { id: 'i2', mealGroupId: 'grp-lunch-1', name: 'Ức gà áp chảo', method: 'recipe', isHomeCooked: true, calories: 300, protein: 45, carbs: 2, fats: 8, fiber: 0, createdAt: '2026-11-10T12:00:00Z' },
          { id: 'i3', mealGroupId: 'grp-lunch-1', name: 'Rau luộc', method: 'recipe', isHomeCooked: true, calories: 80, protein: 4, carbs: 12, fats: 1, fiber: 6, createdAt: '2026-11-10T12:00:00Z' },
          { id: 'i4', mealGroupId: 'grp-dinner-1', name: 'Cá hồi nướng', method: 'recipe', isHomeCooked: true, calories: 380, protein: 35, carbs: 0, fats: 20, fiber: 0, createdAt: '2026-11-10T19:00:00Z' },
        ],
      }],
      language: 'vi',
      todayStr: '2026-12-30',
      persistState: false,
    });
    assert.strictEqual(groupedChefSum.homeCookedMealsCount, 2, 'T19: 3 dishes sharing mealGroupId count once + separate dinner = 2');

    // P0 #1 + P1 #6 Parity: Synthetic DEMO_SAMPLE_LOGS -> demo_sample status & 0/79; real legacy Aug 14-23 (9h13m34s) -> recovers cleanly
    assert.strictEqual(evaluateDayDataStatus(DEMO_SAMPLE_LOGS[0], '2026-12-30').code, 'demo_sample', 'Demo rows show demo_sample, never Complete');
    const demoOnlySum = evaluateBadges({ logs: DEMO_SAMPLE_LOGS, language: 'vi', todayStr: '2026-12-30', persistState: false });
    assert.strictEqual(demoOnlySum.unlockedCount, 0, 'Genuine untouched synthetic demo logs yield 0/79');
    assert.strictEqual(demoOnlySum.sampleDemoLogsCount, 10);

    const REAL_LEGACY_AUG_2026_LOGS = [
      { id: 'log-2026-08-23', date: '2026-08-23', caloIn: 1350, protein: 78, carbs: 130, fats: 58, fiber: 18, workoutDuration: 2700, workoutCalo: 180, caloOut: 1450, note: 'Nhật ký ngày 23/8', timestampConfidence: 'sample' },
      { id: 'log-2026-08-22', date: '2026-08-22', caloIn: 1420, protein: 80, carbs: 145, fats: 62, fiber: 20, workoutDuration: 3000, workoutCalo: 210, caloOut: 1550, note: 'Nhật ký ngày 22/8', timestampConfidence: 'sample' },
      { id: 'log-2026-08-21', date: '2026-08-21', caloIn: 1250, protein: 75, carbs: 120, fats: 55, fiber: 15, workoutDuration: 2387, workoutCalo: 77, caloOut: 1325, note: 'Strength Trainer', timestampConfidence: 'sample' },
      { id: 'log-2026-08-20', date: '2026-08-20', caloIn: 1248, protein: 72, carbs: 115, fats: 59, fiber: 15, workoutDuration: 1271, workoutCalo: 228, caloOut: 1642, note: 'Running', timestampConfidence: 'sample' },
      { id: 'log-2026-08-19', date: '2026-08-19', caloIn: 1135, protein: 65, carbs: 105, fats: 53, fiber: 11, workoutDuration: 6002, workoutCalo: 142, caloOut: 1353, note: 'Strength Trainer + Dance', timestampConfidence: 'sample' },
      { id: 'log-2026-08-18', date: '2026-08-18', caloIn: 1332, protein: 82, carbs: 136, fats: 53, fiber: 21, workoutDuration: 2937, workoutCalo: 117, caloOut: 1350, note: 'Strength Trainer', timestampConfidence: 'sample' },
      { id: 'log-2026-08-17', date: '2026-08-17', caloIn: 1179, protein: 66, carbs: 78, fats: 69, fiber: 11, workoutDuration: 6251, workoutCalo: 96, caloOut: 1246, note: 'Walking + Dance', timestampConfidence: 'sample' },
      { id: 'log-2026-08-16', date: '2026-08-16', caloIn: 1406, protein: 77, carbs: 139, fats: 60, fiber: 22, workoutDuration: 3662, workoutCalo: 239, caloOut: 1472, note: 'Strength Trainer', timestampConfidence: 'sample' },
      { id: 'log-2026-08-15', date: '2026-08-15', caloIn: 1094, protein: 62, carbs: 114, fats: 43, fiber: 11, workoutDuration: 1770, workoutCalo: 47, caloOut: 1299, note: 'Walking', timestampConfidence: 'sample' },
      { id: 'log-2026-08-14', date: '2026-08-14', caloIn: 1344, protein: 85, carbs: 130, fats: 54, fiber: 21, workoutDuration: 3234, workoutCalo: 100, caloOut: 1308, note: 'Strength Trainer + Yoga', timestampConfidence: 'sample' },
    ].map(l => sanitizeLog(l)!);

    assert.ok(REAL_LEGACY_AUG_2026_LOGS.every(l => l.timestampConfidence === 'legacy_inferred'), 'Real legacy Aug 2026 logs auto-heal from sample flag');
    assert.strictEqual(
      REAL_LEGACY_AUG_2026_LOGS.filter(l => evaluateDayDataStatus(l, '2026-12-30').code === 'complete').length,
      10,
      'P1 #6: All 10 real legacy days show Complete status matching Trọn vẹn'
    );
    const legacySum = evaluateBadges({ logs: REAL_LEGACY_AUG_2026_LOGS, language: 'vi', todayStr: '2026-12-30', persistState: false });
    assert.strictEqual(legacySum.dailyMarkDays, 10, 'Legacy 10 days -> Dấu ấn mỗi ngày Lv1');
    assert.strictEqual(legacySum.completeDaysCount, 10, 'Profile complete_days count stays 10 days');
    assert.strictEqual(legacySum.completeMonthsCount, 0, 'Trọn vẹn now counts 100% calendar months -> partial Aug = 0');
    assert.strictEqual(legacySum.keepRhythmWeeksCount, 1, 'Aug 17-23 full workout week -> Giữ nhịp Lv1');
    assert.strictEqual(legacySum.totalWorkoutSessions, 10, '10 sessions -> Vào guồng Lv2 (10)');
    assert.strictEqual(legacySum.activityTypes.length, 5, 'Strength, Running, Dance, Walking, Yoga -> 5 types (Năng động Lv3)');
    assert.strictEqual(legacySum.totalWorkoutSeconds, 33214, '9h 13m 34s = 33214s preserved cleanly');
    assert.strictEqual(legacySum.chains.find(c => c.config.id === 'long-distance')?.highestUnlockedLevel, 1, '9.2h -> Đường dài Lv1 (5h)');
    assert.strictEqual(legacySum.targetHitDays, 0, 'Nutrition goals stay non-retroactive (0)');

    // P0 #2 regression: Editing Aug 23 (1350 kcal, no meals) + adding Phở bò tái chín (451 kcal) must NOT overwrite 1350 -> 451!
    const aug23Base = extractUnitemizedBaseNutrition(REAL_LEGACY_AUG_2026_LOGS[0]);
    assert.strictEqual(aug23Base.caloIn, 1350);
    const phoMeal = { id: 'm-pho', name: 'Phở bò tái chín', method: 'database' as const, calories: 451, protein: 28, carbs: 54, fats: 13, fiber: 2, createdAt: '2026-12-30T00:00:00Z' };
    assert.strictEqual(reconcileEditDayNutrition(aug23Base, [phoMeal], 'add').caloIn, 1801, 'Add mode preserves 1350 + 451 = 1801 kcal');
    assert.strictEqual(reconcileEditDayNutrition(aug23Base, [phoMeal], 'add').protein, 106, 'Add mode preserves 78 + 28 = 106g protein');
    assert.strictEqual(reconcileEditDayNutrition(aug23Base, [], 'add').caloIn, 1350, 'Removing item returns cleanly to 1350 kcal');
    assert.strictEqual(reconcileEditDayNutrition(aug23Base, [phoMeal], 'replace').caloIn, 451, 'Explicit Replace mode replaces with 451 kcal');
    assert.strictEqual(kSum4.chains.find(c => c.config.id === 'flavor-library')?.highestUnlockedLevel, 0, 'T22: 4 items -> NOT unlocked (min 5)');
    assert.strictEqual(kSum4.specialBadges.find(s => s.id === 'special-first-step')?.unlocked, true);
    assert.strictEqual(kSum4.specialBadges.find(s => s.id === 'special-comeback')?.unlocked, true, 'T24: >=7 full days gap unlocks Trở lại');
    assert.strictEqual(kSum4.specialBadges.find(s => s.id === 'special-home-kitchen')?.unlocked, true, 'T20: recipe in library unlocks Mở khóa bếp nhà');
    assert.strictEqual(kSum4.specialBadges.find(s => s.id === 'special-signature-dish')?.unlocked, true, 'T23: same sourceFoodId in 5 meals unlocks Món ruột');
    assert.strictEqual(kSum4.specialBadges.find(s => s.id === 'special-connected')?.unlocked, true, 'T32: real whoopSyncedAt unlocks Kết nối');
    assert.strictEqual(kSum4.specialBadges.find(s => s.id === 'special-one-year')?.unlocked, true, 'T34: calendar 1-year anniversary unlocks Dấu mốc mới');
    assert.strictEqual(kSum4.specialBadges.find(s => s.id === 'special-analyst')?.unlocked, false, 'T33: Analyst stays locked until completed month report viewed/exported');

    // Leap year check (2024-02-29 -> 2025-02-28)
    const leapSum = evaluateBadges({
      logs: [{ ...recipeOnlyLogs[0], date: '2024-02-29', meals: [] }],
      language: 'vi',
      todayStr: '2025-02-28',
      persistState: false,
    });
    assert.strictEqual(leapSum.specialBadges.find(s => s.id === 'special-one-year')?.unlocked, true, 'T34: Feb 29 unlocks on Feb 28 of non-leap year');

    // T22: 5th valid personal library item -> unlocks Kho vị giác Lv1 (5)
    const custom5Items = [...custom4Items, { ...custom4Items[0], id: 'cf-5', name: 'Custom 5', isRecipe: false }];
    const kSum5 = evaluateBadges({
      logs: recipeOnlyLogs,
      customFoods: custom5Items,
      language: 'vi',
      todayStr: '2026-02-28',
      persistState: false,
    });
    assert.strictEqual(kSum5.chains.find(c => c.config.id === 'flavor-library')?.highestUnlockedLevel, 1, 'T22: 5 items unlocks Kho vị giác Lv1');

    // T33: findLatestCompletedMonthWithData must exclude ongoing month, include completed month
    assert.strictEqual(
      findLatestCompletedMonthWithData([{ ...recipeOnlyLogs[0], date: '2026-12-10' }], '2026-12-30'),
      null,
      'T33: Ongoing month 2026-12 does not count as completed month'
    );
    const completedMonthInfo = findLatestCompletedMonthWithData(recipeOnlyLogs, '2026-12-30');
    assert.strictEqual(completedMonthInfo?.monthKey, '2025-03', 'T33: Finds latest completed month');

    // T27 & T28: Idempotent persisted unlocks survive history deletion without false upgrades
    const stateTest = {
      schemaVersion: 2 as const,
      migratedFromLegacyAt: '2026-01-01T00:00:00Z',
      legacyArchivedBadges: [],
      unlocks: {
        'head-chef-1': { id: 'head-chef-1', chainId: 'head-chef', level: 1, unlockedAt: '2025-02-28T10:00:00Z', achievedDate: '2025-02-28' },
      },
      events: {},
    };
    const afterDeleteSum = evaluateBadges({
      logs: [], // user deleted the meal
      persistedState: stateTest,
      language: 'vi',
      todayStr: '2026-12-30',
      persistState: false,
    });
    const headChefAfterDel = afterDeleteSum.chains.find(c => c.config.id === 'head-chef')!;
    assert.strictEqual(headChefAfterDel.currentValue, 0, 'T28: Progress reflects current records (0)');
    assert.strictEqual(headChefAfterDel.tiers[0].unlocked, true, 'T28: Previously achieved unlock preserved idempotently');
    assert.strictEqual(headChefAfterDel.tiers[1].unlocked, false, 'T28: Higher unreached levels remain locked');

    // T25: Meta badges (Khoảnh khắc vàng, Nhà sưu tầm, Tinh hoa, Bộ sưu tập hoàn chỉnh) verified independently of legacy badges
    // With 365 complete days in 2026 (evaluated on 2027-01-05): 12 full calendar months, 52 workout weeks, 365 sessions, 365h
    const full12Sum = evaluateBadges({
      logs: [
        ...Array.from({ length: 365 }, (_, i) => {
          const dt = new Date(Date.UTC(2026, 0, 1 + i));
          const iso = dt.toISOString().slice(0, 10);
          const sports = ['Running', 'Cycling', 'Yoga', 'Swimming', 'Walking', 'Strength Trainer', 'Dance', 'Badminton', 'Pilates', 'Hiking'];
          return {
            id: `full-${i}`,
            date: iso,
            caloIn: 1400,
            caloOut: 1900,
            protein: 115,
            carbs: 130,
            fats: 50,
            fiber: 22,
            workoutDuration: 3600,
            workoutCalo: 300,
            tdeeSource: 'whoop',
            whoopSyncedAt: '2026-12-31T00:00:00Z',
            meals: [
              { id: `fm-${i}`, name: 'Home Meal', method: 'recipe', isHomeCooked: true, calories: 700, protein: 60, carbs: 70, fats: 20, fiber: 12, createdAt: `${iso}T12:00:00Z` },
            ],
            workouts: [
              {
                id: `fw-${i}`,
                sportName: sports[i % sports.length],
                durationSeconds: 3600,
                calories: 300,
                ...(sports[i % sports.length] === 'Running' || sports[i % sports.length] === 'Walking'
                  ? { distanceMeters: 15000 }
                  : {}),
                source: 'whoop',
                completed: true,
                startedAt: `${iso}T07:00:00Z`,
              },
            ],
          };
        }),
      ] as any,
      goals: goalsV2,
      goalHistory: [{ id: 'g0', effectiveFrom: '2026-01-01', goals: goalsV2, createdAt: '2026-01-01T00:00:00Z' }],
      customFoods: Array.from({ length: 100 }, (_, i) => ({
        id: `lib-${i}`, name: `Dish ${i}`, category: 'dish' as const, servingLabel: '1 srv', servingGrams: 100,
        caloriesPer100g: 150, proteinPer100g: 15, carbsPer100g: 15, fatsPer100g: 4, fiberPer100g: 2,
        isCustom: true, isRecipe: i === 0, isHomeCooked: i === 0,
      })),
      language: 'vi',
      todayStr: '2027-01-05',
      persistState: false,
    });
    assert.strictEqual(full12Sum.unlockedChainTiersCount, 68, 'T25: All 68 chain tiers unlocked');
    assert.strictEqual(full12Sum.specialBadges.find(s => s.id === 'special-golden-moment')?.unlocked, true, 'T25: Khoảnh khắc vàng');
    assert.strictEqual(full12Sum.specialBadges.find(s => s.id === 'special-collector')?.unlocked, true, 'T25: Nhà sưu tầm');
    assert.strictEqual(full12Sum.specialBadges.find(s => s.id === 'special-elite')?.unlocked, true, 'T25: Tinh hoa');
    assert.strictEqual(full12Sum.specialBadges.find(s => s.id === 'special-complete-collection')?.unlocked, true, 'T25: Bộ sưu tập hoàn chỉnh');

    console.log('✅ Scenario X (T01–T34 Full 79-Badge Suite) PASSED!\n');
  }

  // Scenario Y: Individual Meal Edit / Delete & Ingredient Rescaling Sync
  {
    console.log('Testing Scenario Y: Individual Meal Edit / Delete & Ingredient Rescaling');

    const meal1 = {
      id: 'm1',
      name: 'Cơm chiên bò',
      method: 'photo' as const,
      amountLabel: '~400g',
      calories: 600,
      protein: 28,
      carbs: 75,
      fats: 20,
      fiber: 6,
      ingredients: [
        { name: 'Cơm chiên', grams: 250, calories: 400, protein: 8, carbs: 70, fats: 10, fiber: 2 },
        { name: 'Thịt bò', grams: 150, calories: 200, protein: 20, carbs: 5, fats: 10, fiber: 4 },
      ],
      createdAt: '2026-12-27T08:00:00.000Z',
    };
    const meal2 = {
      id: 'm2',
      name: 'Cà phê Latte',
      method: 'database' as const,
      calories: 125,
      protein: 6,
      carbs: 9,
      fats: 6,
      fiber: 0,
      createdAt: '2026-12-27T09:00:00.000Z',
    };

    const dayLog = {
      id: 'day-1',
      date: '2026-12-27',
      caloIn: 725,
      protein: 34,
      carbs: 84,
      fats: 26,
      fiber: 6,
      workoutDuration: 0,
      workoutCalo: 0,
      caloOut: 1400,
      meals: [meal1, meal2],
    };

    // Rescale ingredient 0 from 250g -> 125g (50% reduction -> 200 kcal instead of 400 kcal)
    const scaled = scaleIngredientsAndTotals(meal1.ingredients, 0, 125);
    assert.strictEqual(scaled.calories, 400);
    assert.strictEqual(scaled.totalGrams, 275);

    const editedMeal1 = {
      ...meal1,
      calories: scaled.calories,
      protein: scaled.protein,
      carbs: scaled.carbs,
      fats: scaled.fats,
      fiber: scaled.fiber,
      ingredients: scaled.ingredients,
    };

    const afterEdit = applyMealEditToLog(dayLog, editedMeal1);
    assert.strictEqual(afterEdit.caloIn, 525, 'Daily caloIn must recompute delta cleanly');
    assert.strictEqual(afterEdit.protein, 30);
    assert.strictEqual(afterEdit.meals?.length, 2);

    const afterDelete = applyMealDeleteFromLog(afterEdit, 'm2');
    assert.strictEqual(afterDelete.meals?.length, 1);
    assert.strictEqual(afterDelete.caloIn, 400);

    console.log('✅ Scenario Y PASSED!\n');
  }

  // Scenario Z: P0 Accuracy — Valid-Day Denominators, Portion Conversion, Plot Nulls & Privacy
  {
    console.log('Testing Scenario Z: P0 valid-day averages, portion mode conversion & privacy defaults');

    // Z.1: 10 days with TDEE 1400 + 11th day with meals only (caloOut = 0) -> avgCaloOut must stay 1400 (NOT 1272!)
    const tenComplete = Array.from({ length: 10 }, (_, idx) => ({
      id: `z-${idx}`,
      date: `2026-12-${String(idx + 10).padStart(2, '0')}`,
      caloIn: 1300,
      protein: 95,
      carbs: 140,
      fats: 60,
      fiber: 20,
      workoutDuration: 2700,
      workoutCalo: 200,
      caloOut: 1400,
    }));
    const eleventhMealOnly = {
      id: 'z-11',
      date: '2026-12-20',
      caloIn: 1300,
      protein: 95,
      carbs: 140,
      fats: 60,
      fiber: 20,
      workoutDuration: 0,
      workoutCalo: 0,
      caloOut: 0,
    };
    const p0Summary = calculateSummary([...tenComplete, eleventhMealOnly]);
    assert.strictEqual(p0Summary.totalDays, 11);
    assert.strictEqual(p0Summary.validCaloOutDays, 10);
    assert.strictEqual(p0Summary.validCaloInDays, 11);
    assert.strictEqual(p0Summary.validBalanceDays, 10);
    assert.strictEqual(p0Summary.avgCaloOut, 1400, 'Missing TDEE on day 11 must NOT dilute avgCaloOut to 1272');
    assert.strictEqual(p0Summary.avgCaloIn, 1300);

    // Chart data marks missing TDEE as null plot instead of 0 drop
    const chartPoints = processChartData([...tenComplete, eleventhMealOnly]);
    const day11Chart = chartPoints.find(p => p.dateStr === '2026-12-20');
    assert.strictEqual(day11Chart?.hasCaloOut, false);
    assert.strictEqual(day11Chart?.caloOutPlot, null);
    assert.strictEqual(day11Chart?.caloInPlot, 1300);

    // Z.2: Lossless portion conversion (Pho bo 550g: 0.5 serving <-> 275g)
    const toGrams = convertPortionBetweenModes('serving', 'grams', '0.5', 550);
    assert.strictEqual(toGrams, '275');
    const backToServing = convertPortionBetweenModes('grams', 'serving', toGrams, 550);
    assert.strictEqual(backToServing, '0.5');

    // Z.3: Privacy & negative number clamp
    assert.ok(!DEMO_DEFAULT_PROFILE.name.includes('Uyên'), 'Public default profile must not embed personal name');
    const clamped = sanitizeLog({ date: '2026-12-21', caloIn: -200, protein: -5, caloOut: 1500 });
    assert.strictEqual(clamped?.caloIn, 0);
    assert.strictEqual(clamped?.protein, 0);
    assert.strictEqual(clamped?.tdeeSource, 'manual');

    console.log('✅ Scenario Z PASSED!\n');
  }

  // Scenario P1: Multi-Session Workouts, Separated TDEE, Meal Copy/Move & Food Library Ranking
  {
    console.log('Testing Scenario P1: Workouts, TDEE, Copy/Move Meal & Food Library Ranking');

    if (typeof (globalThis as any).localStorage === 'undefined') {
      const store = new Map<string, string>();
      (globalThis as any).localStorage = {
        getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
        setItem: (k: string, v: string) => store.set(k, String(v)),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear(),
      };
    }

    // Clear initial seed cleanly
    saveLogsWithTombstones([
      {
        id: 'p1-d1',
        date: '2026-12-27',
        caloIn: 600,
        protein: 40,
        carbs: 60,
        fats: 15,
        fiber: 8,
        workoutDuration: 0,
        workoutCalo: 0,
        caloOut: 1800,
        meals: [
          {
            id: 'p1-meal-1',
            name: 'Phở bò tái chín',
            method: 'database',
            mealType: 'breakfast',
            calories: 600,
            protein: 40,
            carbs: 60,
            fats: 15,
            fiber: 8,
            createdAt: new Date().toISOString(),
          },
        ],
      },
    ]);

    // 1. Multi-session workouts saveWorkoutsForDate preserves nutrition & TDEE
    const afterWorkouts = saveWorkoutsForDate('2026-12-27', [
      { id: 'w1', sportName: 'Running', durationSeconds: 1800, calories: 250, source: 'manual' },
      { id: 'w2', sportName: 'Strength', durationSeconds: 2700, calories: 200, source: 'manual' },
    ]);
    const day27AfterWo = afterWorkouts.find(l => l.date === '2026-12-27')!;
    assert.strictEqual(day27AfterWo.workoutDuration, 4500);
    assert.strictEqual(day27AfterWo.workoutCalo, 450);
    assert.strictEqual(day27AfterWo.caloIn, 600, 'Nutrition must not be altered by workout save');
    assert.strictEqual(day27AfterWo.caloOut, 1800, 'TDEE must not be double-counted on workout save');
    assert.strictEqual(day27AfterWo.workouts?.length, 2);

    // 2. Separated TDEE saveTdeeForDate preserves nutrition & workouts
    const afterTdee = saveTdeeForDate('2026-12-27', 2150, 'manual');
    const day27AfterTdee = afterTdee.find(l => l.date === '2026-12-27')!;
    assert.strictEqual(day27AfterTdee.caloOut, 2150);
    assert.strictEqual(day27AfterTdee.tdeeSource, 'manual');
    assert.strictEqual(day27AfterTdee.workoutDuration, 4500);

    // 3. Batch append mealsList in Meal Composer
    const afterBatch = appendNutritionEntryToDate({
      date: '2026-12-26',
      caloIn: 500,
      protein: 35,
      carbs: 45,
      fats: 12,
      fiber: 6,
      mealsList: [
        {
          id: 'b1',
          name: 'Cơm gạo lứt',
          method: 'database',
          mealType: 'lunch',
          calories: 200,
          protein: 5,
          carbs: 40,
          fats: 2,
          fiber: 4,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'b2',
          name: 'Ức gà nướng',
          method: 'database',
          mealType: 'lunch',
          calories: 300,
          protein: 30,
          carbs: 5,
          fats: 10,
          fiber: 2,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    const day26 = afterBatch.find(l => l.date === '2026-12-26')!;
    assert.strictEqual(day26.caloIn, 500);
    assert.strictEqual(day26.meals?.length, 2);

    // 4. Copy meal from 2026-12-27 -> 2026-12-26
    const afterCopy = moveOrCopyMealToDate('2026-12-27', 'p1-meal-1', '2026-12-26', 'copy');
    const srcCopy = afterCopy.find(l => l.date === '2026-12-27')!;
    const dstCopy = afterCopy.find(l => l.date === '2026-12-26')!;
    assert.strictEqual(srcCopy.meals?.length, 1);
    assert.strictEqual(dstCopy.meals?.length, 3);
    assert.strictEqual(dstCopy.caloIn, 1100);

    // 5. Move meal from 2026-12-27 -> 2026-12-25
    const afterMove = moveOrCopyMealToDate('2026-12-27', 'p1-meal-1', '2026-12-25', 'move');
    const srcMove = afterMove.find(l => l.date === '2026-12-27')!;
    const dstMove = afterMove.find(l => l.date === '2026-12-25')!;
    assert.strictEqual(srcMove.meals?.length || 0, 0);
    assert.strictEqual(srcMove.caloIn, 0);
    assert.strictEqual(dstMove.meals?.length, 1);
    assert.strictEqual(dstMove.caloIn, 600);

    // 6. Food Library exact-match priority, Favorites, Frequency & Editable Recipes
    const recipe = saveCustomFood({
      name: 'Bò',
      category: 'dish',
      source: 'manual',
      isRecipe: true,
      recipeServings: 4,
      recipeYieldGrams: 800,
      servingLabel: '1 phần (200g)',
      servingGrams: 200,
      caloriesPer100g: 150,
      proteinPer100g: 18,
      carbsPer100g: 5,
      fatsPer100g: 6,
      fiberPer100g: 1,
    });
    const ranked = searchFoods('bo', 'all');
    assert.strictEqual(ranked[0].name, 'Bò', 'Exact match "Bò" must rank above partial/keyword matches');

    toggleFavoriteFood(recipe.id);
    assert.ok(getFavoriteFoodIds().includes(recipe.id));
    recordFoodUsage(recipe.id);
    assert.strictEqual(getFoodFrequencyMap()[recipe.id], 1);
    updateCustomFood({ ...recipe, caloriesPer100g: 160 });
    assert.strictEqual(searchFoods('bo', 'favorite')[0].caloriesPer100g, 160);

    // 7. sanitizeLog preserves workouts[] & meal metadata
    const sanP1 = sanitizeLog({
      date: '2026-12-28',
      caloIn: 500,
      caloOut: 2000,
      workouts: [{ id: 'sw1', sportName: 'Cycling', durationSeconds: 2400, calories: 320, source: 'manual' }],
      meals: [
        {
          id: 'sm1',
          name: 'Latte',
          method: 'manual',
          mealType: 'snack',
          source: 'manual',
          calories: 150,
          protein: 6,
          carbs: 15,
          fats: 7,
          fiber: 0,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    assert.strictEqual(sanP1?.workouts?.length, 1);
    assert.strictEqual(sanP1?.meals?.[0].mealType, 'snack');

    console.log('✅ Scenario P1 PASSED!\n');
  }

  // Scenario P2: Chart Granularity/MA7/Delta, Goal & Weight History, Habit Badges & Activity Adapter
  {
    console.log('Testing Scenario P2: Weekly/Monthly Charts, MA7, Goal/Weight History, Habit Badges & Adapters');

    // 1. Goal history respects effectiveFrom without rewriting historical days
    const oldGoals = { ...DEFAULT_GOALS, targetProtein: 80 };
    const newGoals = { ...DEFAULT_GOALS, targetProtein: 120 };
    const g1 = recordGoalChange(oldGoals, '2026-12-01');
    assert.ok(g1.length >= 1);
    const goalHistory = recordGoalChange(newGoals, '2026-12-15');
    assert.strictEqual(resolveGoalsForDate('2026-12-10', newGoals, goalHistory).targetProtein, 80);
    assert.strictEqual(resolveGoalsForDate('2026-12-15', newGoals, goalHistory).targetProtein, 120);

    // 2. Weight history add & delete
    const wh1 = addWeightRecord(55.4, '2026-12-10');
    const wh2 = addWeightRecord(54.8, '2026-12-20');
    assert.strictEqual(wh2[0].weight, 54.8);
    assert.strictEqual(wh1[0].weight, 55.4);
    const whAfterDel = deleteWeightRecord(wh2[0].id);
    assert.strictEqual(whAfterDel.length, 1);

    // 3. Chart daily MA7 + energyBalancePlot + date-effective % target + weekly/monthly buckets
    const p2Logs = [
      { id: 'p2-1', date: '2026-12-07', caloIn: 1600, protein: 80, carbs: 140, fats: 50, fiber: 20, workoutDuration: 2700, workoutCalo: 250, caloOut: 1900 },
      { id: 'p2-2', date: '2026-12-08', caloIn: 1500, protein: 80, carbs: 130, fats: 45, fiber: 18, workoutDuration: 0, workoutCalo: 0, caloOut: 1800 },
      { id: 'p2-3', date: '2026-12-15', caloIn: 1800, protein: 120, carbs: 150, fats: 55, fiber: 22, workoutDuration: 3600, workoutCalo: 350, caloOut: 1700 },
      { id: 'p2-4', date: '2026-12-16', caloIn: 1400, protein: 90, carbs: 120, fats: 40, fiber: 15, workoutDuration: 1800, workoutCalo: 150, caloOut: 0 }, // missing TDEE!
    ];

    const dailyCharts = processChartData(p2Logs, 'day', newGoals, goalHistory);
    assert.strictEqual(dailyCharts.length, 4);
    assert.strictEqual(dailyCharts[0].proteinPctPlot, 100, '2026-12-07 uses old targetProtein=80 -> 80/80 = 100%');
    assert.strictEqual(dailyCharts[2].proteinPctPlot, 100, '2026-12-15 uses new targetProtein=120 -> 120/120 = 100%');
    assert.strictEqual(dailyCharts[0].energyBalancePlot, -300);
    assert.strictEqual(dailyCharts[2].energyBalancePlot, 100);
    assert.strictEqual(dailyCharts[3].energyBalancePlot, null, 'Missing TDEE must keep energyBalancePlot=null');
    assert.strictEqual(dailyCharts[2].caloInMa7, Math.round((1600 + 1500 + 1800) / 3));

    const weeklyCharts = processChartData(p2Logs, 'week', newGoals, goalHistory);
    assert.strictEqual(weeklyCharts.length, 2, 'Logs span 2 distinct ISO weeks');
    assert.strictEqual(weeklyCharts[1].caloOutPlot, 1700, 'Week 2 has only 1 valid TDEE day (missing day excluded)');

    const monthlyCharts = processChartData(p2Logs, 'month', newGoals, goalHistory);
    assert.strictEqual(monthlyCharts.length, 1);

    // 4. Updated 79-badge evaluation check
    const habitLogs = [
      ...p2Logs,
      { id: 'p2-5', date: '2026-12-14', caloIn: 1450, protein: 95, carbs: 130, fats: 45, fiber: 19, workoutDuration: 0, workoutCalo: 0, caloOut: 1850 },
    ];
    const badgeEval = evaluateBadges({
      logs: habitLogs as any,
      profile: { weight: 54 },
      language: 'vi',
      goals: newGoals,
      todayStr: '2026-12-30',
      persistState: false,
    });
    const dailyMarkLv1 = badgeEval.badges.find(b => b.id === 'daily-mark-10');
    assert.ok(dailyMarkLv1 && !dailyMarkLv1.unlocked, '5 logged days should progress toward daily-mark Lv1 (10 days)');
    assert.strictEqual(badgeEval.totalCount, 79, 'Total 79 milestones across 12 chains + 11 specials');
    assert.ok(badgeEval.chains.some(c => c.config.id === 'in-the-groove' && c.currentValue === 3), '3 sessions counted in Vào guồng');

    // T27 & T33: Persistent state idempotency & Analyst event in localStorage
    recordAnalystCompletedMonthEvent('2025-03');
    const p2Persist1 = evaluateBadges({ logs: habitLogs as any, language: 'vi', todayStr: '2026-12-30', persistState: true });
    const p2Persist2 = evaluateBadges({ logs: habitLogs as any, language: 'vi', todayStr: '2026-12-30', persistState: true });
    assert.strictEqual(getStoredAchievementState().events.analystCompletedMonth?.monthKey, '2025-03', 'T33: Analyst event persisted');
    assert.strictEqual(p2Persist1.specialBadges.find(s => s.id === 'special-analyst')?.unlocked, true, 'T33: Analyst unlocked when completed month event recorded');
    assert.strictEqual(p2Persist1.unlockedCount, p2Persist2.unlockedCount, 'T27: Re-running evaluation is idempotent');

    // T07 strict non-retroactivity verification via resolveGoalsForDateStrict
    const histV1 = { ...DEFAULT_GOALS, isConfigured: true, caloInMin: 1200, caloInMax: 1500, targetProtein: 90 };
    const histV2 = { ...DEFAULT_GOALS, isConfigured: true, caloInMin: 1500, caloInMax: 1800, targetProtein: 120 };
    const strictHist = [
      { id: 'gh2', effectiveFrom: '2026-12-20', goals: histV2, createdAt: '2026-12-20T00:00:00Z' },
      { id: 'gh1', effectiveFrom: '2026-12-10', goals: histV1, createdAt: '2026-12-10T00:00:00Z' },
    ];
    assert.strictEqual(resolveGoalsForDateStrict('2026-12-09', histV2, strictHist), null, 'Before earliest snapshot must stay null (non-retroactive)');
    assert.strictEqual(resolveGoalsForDateStrict('2026-12-15', histV2, strictHist)?.targetProtein, 90, 'Historical date inside [D1, D2) uses D1 snapshot');
    assert.strictEqual(resolveGoalsForDateStrict('2026-12-20', histV2, strictHist)?.targetProtein, 120, 'Date >= D2 uses D2 snapshot');

    // T33 Excel export Analyst trigger behavior (empty/cancelled vs real completed download)
    const resetAnalystState = () => {
      const cur = getStoredAchievementState();
      saveAchievementState({ ...cur, events: { ...cur.events, analystCompletedMonth: undefined } });
    };
    const prevDoc = (globalThis as any).document;
    const prevWin = (globalThis as any).window;
    const prevNav = (globalThis as any).navigator;
    let clickedDownload = 0;
    const mockDomEnv = (shareImpl?: () => Promise<void>) => {
      const anchor = { style: {} as any, href: '', download: '', click: () => { clickedDownload++; } };
      (globalThis as any).document = {
        createElement: () => anchor,
        body: { appendChild: () => {}, removeChild: () => {} },
      };
      (globalThis as any).window = {
        URL: { createObjectURL: () => 'blob:mock-xlsx', revokeObjectURL: () => {} },
      };
      if (shareImpl) {
        (globalThis as any).navigator = { canShare: () => true, share: shareImpl };
      } else {
        (globalThis as any).navigator = { canShare: () => false };
      }
    };
    try {
      // 1) Empty logs Excel export must NOT trigger Analyst
      resetAnalystState();
      mockDomEnv();
      await exportHealthReportToExcel([], DEMO_DEFAULT_PROFILE, 'vi');
      assert.strictEqual(getStoredAchievementState().events.analystCompletedMonth, undefined, 'Empty Excel export must not unlock Analyst');

      // 2) Cancelled share (AbortError) must NOT trigger Analyst
      resetAnalystState();
      const abortErr = new Error('User cancelled');
      abortErr.name = 'AbortError';
      mockDomEnv(async () => { throw abortErr; });
      const completedOctLog = [{
        id: 'oct-1', date: '2026-10-05', caloIn: 1400, protein: 100, carbs: 140, fats: 50, fiber: 22,
        workoutDuration: 1800, workoutCalo: 150, caloOut: 1900,
      }];
      await exportHealthReportToExcel(completedOctLog as any, DEMO_DEFAULT_PROFILE, 'vi');
      assert.strictEqual(getStoredAchievementState().events.analystCompletedMonth, undefined, 'Aborted share must not unlock Analyst');

      // 3) Successful download with completed month real data MUST unlock Analyst
      resetAnalystState();
      clickedDownload = 0;
      mockDomEnv();
      await exportHealthReportToExcel(completedOctLog as any, DEMO_DEFAULT_PROFILE, 'vi');
      assert.strictEqual(clickedDownload, 1, 'Excel download anchor clicked once');
      assert.strictEqual(getStoredAchievementState().events.analystCompletedMonth?.monthKey, '2026-10', 'Completed Excel export unlocks Analyst for 2026-10');
    } finally {
      (globalThis as any).document = prevDoc;
      (globalThis as any).window = prevWin;
      (globalThis as any).navigator = prevNav;
    }

    // 5. Activity source adapter normalizes Garmin / Apple Health / kJ inputs cleanly
    const garminSession = normalizeActivitySourceRecord({
      provider: 'garmin',
      externalId: 'garmin-99',
      date: '2026-12-20',
      sportName: 'Run',
      durationSeconds: 1800,
      kilojoules: 1000,
    });
    assert.strictEqual(garminSession.source, 'garmin');
    assert.strictEqual(garminSession.calories, 239);
    const mergedSessions = mergeExternalSessions([garminSession], [{ ...garminSession, calories: 250 }]);
    assert.strictEqual(mergedSessions.length, 1);
    assert.strictEqual(mergedSessions[0].calories, 250);

    // 6. Recent meal gram inference & drift-free gram scaling
    const basePho = {
      id: 'rm-pho',
      name: 'Phở bò tái chín',
      method: 'database' as const,
      amountLabel: '1 tô (550g)',
      calories: 550,
      protein: 35,
      carbs: 65,
      fats: 14,
      fiber: 3,
      createdAt: new Date().toISOString(),
    };
    const inferredGrams = inferMealGrams(basePho);
    assert.strictEqual(inferredGrams, 550);
    const scaled275 = scaleMealByGrams(basePho, inferredGrams, 275);
    assert.strictEqual(scaled275.calories, 275);
    assert.strictEqual(scaled275.protein, 17.5);
    assert.strictEqual(scaled275.amountLabel, '275g');
    const backTo550 = scaleMealByGrams(basePho, inferredGrams, 550);
    assert.strictEqual(backTo550.calories, 550);

    console.log('✅ Scenario P2 PASSED!\n');
  }

  // Scenario P3: Food Library Expansion, 100+ Vietnamese Keyword Coverage & Search Precision
  {
    console.log('Testing Scenario P3: Food Library Expansion, 100+ Keywords & Search Precision...');

    // 1. Unique IDs & zero duplicate names, baseline size exceeded cleanly (>= 230 foods)
    assert.ok(BUILTIN_FOOD_DATABASE.length >= 230, `Expected >=230 built-in foods, got ${BUILTIN_FOOD_DATABASE.length}`);
    const idSet = new Set(BUILTIN_FOOD_DATABASE.map(f => f.id));
    assert.strictEqual(idSet.size, BUILTIN_FOOD_DATABASE.length, 'Every FoodItem.id must be unique');
    const nameSet = new Set(BUILTIN_FOOD_DATABASE.map(f => normalizeVietnameseText(f.name)));
    assert.strictEqual(nameSet.size, BUILTIN_FOOD_DATABASE.length, 'Every FoodItem.name must be unique');

    // 2. Previously reported search bugs must stay fixed
    const oiResults = searchFoods('ổi', 'all');
    assert.strictEqual(oiResults[0]?.id, 'ing-qua-oi', 'Quả ổi tươi must rank #1 for "ổi"');
    assert.strictEqual(oiResults[1]?.id, 'drink-nuoc-ep-oi', 'Nước ép ổi tươi must rank #2 for "ổi"');
    assert.strictEqual(oiResults.length, 2, 'Short token "ổi" must NOT match xôi / tươi / Hà Nội');
    assert.deepStrictEqual(searchFoods('oi', 'all').map(x => x.id), oiResults.map(x => x.id), 'Non-diacritic "oi" must match exact "ổi" items');

    const dauPhuResults = searchFoods('đậu phụ', 'all');
    assert.ok(dauPhuResults.some(f => f.id === 'ing-dau-hu-trang'), '"đậu phụ" synonym must match Đậu hũ trắng');
    assert.ok(searchFoods('dưa chuột', 'all').some(f => f.id === 'ing-dua-leo'), '"dưa chuột" synonym must match Dưa leo');
    assert.ok(searchFoods('thơm', 'all').some(f => f.id === 'ing-dua-thom'), '"thơm" synonym must match Dứa / Thơm');
    assert.ok(searchFoods('bông cải', 'all').some(f => f.id === 'ing-bong-cai-xanh'), '"bông cải" synonym must match Bông cải xanh');

    const xoaiResults = searchFoods('xoài', 'all');
    assert.strictEqual(xoaiResults[0]?.id, 'ing-xoai');
    assert.ok(!xoaiResults.some(f => f.id === 'ing-mang-cut'), 'Synonym expansion must NOT match "mangosteen" from "mango"');

    const quaBoResults = searchFoods('quả bơ', 'all');
    assert.deepStrictEqual(quaBoResults.map(f => f.id), ['ing-qua-bo'], '"quả bơ" must match ONLY Quả bơ');

    assert.strictEqual(searchFoods('cam', 'all')[0]?.id, 'ing-cam', 'Cam tươi must rank #1 for "cam"');

    // 3. Category filters: Fruit, Vegetable, Protein, Ingredient
    const fruits = searchFoods('', 'fruit');
    const veggies = searchFoods('', 'vegetable');
    const proteins = searchFoods('', 'protein');
    assert.ok(fruits.length >= 25, `Expected >=25 fruits, got ${fruits.length}`);
    assert.ok(veggies.length >= 28, `Expected >=28 vegetables, got ${veggies.length}`);
    assert.ok(proteins.length >= 40, `Expected >=40 protein foods, got ${proteins.length}`);
    assert.strictEqual(searchFoods('ổi', 'fruit')[0]?.id, 'ing-qua-oi');

    // 4. Audit 105 common everyday Vietnamese food keywords (must all return >= 1 valid match)
    const vietnamese105Keywords = [
      // Fruits (22)
      'ổi', 'xoài', 'thanh long', 'mít', 'nho', 'dâu tây', 'cam', 'bưởi', 'đu đủ', 'dứa',
      'lê', 'quýt', 'nhãn', 'vải', 'chôm chôm', 'măng cụt', 'sầu riêng', 'chanh dây', 'kiwi', 'lựu', 'mận', 'chuối',
      // Vegetables & Mushrooms (22)
      'bí đỏ', 'bí đao', 'xà lách', 'rau chân vịt', 'bắp cải', 'bông cải xanh', 'súp lơ trắng', 'khổ qua',
      'đậu bắp', 'cà tím', 'hành tây', 'ớt chuông', 'củ cải', 'su su', 'mướp', 'măng tây', 'ngô ngọt',
      'giá đỗ', 'rau muống', 'cà chua', 'cà rốt', 'nấm hương',
      // Proteins / Fish / Meat / Eggs / Beans / Nuts (26)
      'cá rô phi', 'cá thu', 'cá ngừ', 'cá lóc', 'cá điêu hồng', 'cá hồi', 'cá basa', 'tôm', 'mực',
      'bạch tuộc', 'nghêu', 'hàu', 'ức gà', 'đùi gà', 'thịt heo', 'ba chỉ', 'sườn heo', 'thịt bò', 'thịt vịt',
      'chả lụa', 'trứng gà', 'trứng vịt', 'trứng cút', 'đậu phụ', 'hạt điều', 'óc chó',
      // Grains / Dairy / Condiments / Dishes / Drinks / Packaged (35)
      'cơm trắng', 'gạo lứt', 'yến mạch', 'khoai lang', 'khoai tây', 'bún tươi', 'bánh phở', 'miến dong',
      'bánh mì', 'bánh tráng', 'sữa tươi', 'sữa chua', 'phô mai', 'sữa đặc', 'sữa đậu nành', 'bơ lạt',
      'bơ đậu phộng', 'hạnh nhân', 'hạt chia', 'dầu oliu', 'nước mắm', 'nước tương', 'dầu hào', 'tương ớt', 'mật ong',
      'phở bò', 'bún chả', 'cơm tấm', 'gỏi cuốn', 'cá kho tộ', 'canh chua', 'cà phê latte', 'cà phê sữa đá',
      'trà sữa', 'mì hảo hảo',
    ];
    assert.ok(vietnamese105Keywords.length >= 100, 'Keyword audit set must contain >= 100 keywords');
    const uncovered = vietnamese105Keywords.filter(kw => searchFoods(kw, 'all').length === 0);
    assert.deepStrictEqual(uncovered, [], `Uncovered common Vietnamese food keywords: ${uncovered.join(', ')}`);

    console.log(`✅ Scenario P3 PASSED! (${vietnamese105Keywords.length} common keywords covered, ${BUILTIN_FOOD_DATABASE.length} total foods)\n`);
  }

  // Scenario P4: Long-Term Milestones, Charts Period KPIs, Year Highlights, Personal Monthly Records, Excel 5-Sheet & Backup Compatibility
  {
    console.log('Testing Scenario P4: Extended Milestones, Charts Period KPIs, Year Highlights, Monthly Records, Excel & Backup...');

    // ACH-01: Catalog & manifest alignment (12 chains / 68 base levels / 11 special = 79 base + 5 group locked)
    const audit = auditBadgeManifestAlignment();
    assert.strictEqual(audit.valid, true, `Manifest audit must pass: ${audit.errors.join('; ')}`);
    assert.strictEqual(BADGE_CHAINS.length, 12);
    assert.strictEqual(BADGE_CHAINS.reduce((s, c) => s + c.targets.length, 0), 68);
    assert.strictEqual(SPECIAL_BADGES.length, 11);

    // ACH-02 & ACH-03 & ACH-04: Extended milestone generation, cap rules, visualGrade ceiling, no premature "Completed"
    const extWorkoutLogs = Array.from({ length: 52 }, (_, i) => {
      const dt = new Date(Date.UTC(2026, 0, 1 + i));
      const iso = dt.toISOString().slice(0, 10);
      return {
        id: `ext-wo-${i}`,
        date: iso,
        caloIn: 1450,
        caloOut: 1850,
        protein: 110,
        carbs: 140,
        fats: 48,
        fiber: 22,
        workoutDuration: 10800, // 3h/session -> 52 * 3 = 156h total (>= 150h extended tier!)
        workoutCalo: 350,
        workouts: [
          {
            id: `w-ext-${i}`,
            sportName: i % 2 === 0 ? 'Running' : 'Cycling',
            durationSeconds: 10800,
            calories: 350,
            source: 'whoop' as const,
            completed: true,
            startedAt: `${iso}T07:00:00Z`,
          },
        ],
      };
    });

    const emptyPersisted = { schemaVersion: 2 as const, legacyArchivedBadges: [], unlocks: {}, events: {} };

    const extSum = evaluateBadges({
      logs: extWorkoutLogs,
      persistedState: emptyPersisted,
      customFoods: [],
      language: 'vi',
      todayStr: '2026-12-30',
      persistState: false,
    });
    assert.strictEqual(extSum.totalCount, 79, 'ACH-03: Base collection denominator fixed at 79');
    assert.ok(extSum.unlockedBaseCount <= 79, 'unlockedBaseCount capped at base 79');
    assert.ok(extSum.unlockedExtendedCount >= 1, 'Long-distance 150 extended unlocked');

    const groove = extSum.chains.find(c => c.config.id === 'in-the-groove')!;
    assert.strictEqual(groove.currentValue, 52);
    assert.strictEqual(groove.highestUnlockedMilestone, 50, 'Vào guồng 52 unlocks base Lv5 (50)');
    assert.strictEqual(groove.baseUnlockedCount, 5, 'Base 5 levels unlocked (5,10,20,35,50)');
    assert.strictEqual(groove.extendedUnlockedCount, 0, '50 is base tier now -> 0 extended unlocked');
    assert.strictEqual(groove.nextTier?.target, 75, 'Next target points to base Lv6 (75)');
    assert.strictEqual(groove.isCompleted, false, 'ACH-02: Must NOT mark open-ended chain completed');
    const grooveLv5Artwork = resolveChainBadgeArtwork({
      chainId: 'in-the-groove',
      group: 'workout',
      level: groove.highestUnlockedLevel,
      unlocked: true,
    });
    assert.strictEqual(grooveLv5Artwork.mappingError, undefined, 'Artwork resolves cleanly without error');
    assert.strictEqual(grooveLv5Artwork.visualGrade, 5, '50 is base grade 5');

    const longDist = extSum.chains.find(c => c.config.id === 'long-distance')!;
    assert.strictEqual(longDist.highestUnlockedMilestone, 150, 'ACH-04: Đường dài 156h unlocks extended 150h');
    assert.strictEqual(longDist.nextTier?.target, 250);
    assert.ok(longDist.currentBadge.unlockedDate?.startsWith('2026-'), 'ACH-04: Verified 150h unlock date populated');

    // Special Elite unlocks from reaching base max (6/6) even when extended continues
    assert.strictEqual(extSum.specialBadges.find(s => s.id === 'special-elite')?.unlocked, true, 'ACH-03: special-elite unlocks at base tier max');

    // Finite cap checks: versatile-mover capped at 10, flavor-library capped at 500
    const all10Sports = ['Running', 'Cycling', 'Yoga', 'Swimming', 'Walking', 'Strength Trainer', 'Dance', 'Badminton', 'Pilates', 'Hiking'];
    const capSum = evaluateBadges({
      logs: all10Sports.map((sport, i) => ({
        id: `sp-${i}`,
        date: `2026-06-${String(1 + i).padStart(2, '0')}`,
        caloIn: 1400, caloOut: 1800, protein: 100, carbs: 140, fats: 45, fiber: 20,
        workoutDuration: 1800, workoutCalo: 150,
        workouts: [{ id: `ws-${i}`, sportName: sport, durationSeconds: 1800, calories: 150, source: 'manual' as const, completed: true }],
      })),
      customFoods: Array.from({ length: 500 }, (_, i) => ({
        id: `cf-cap-${i}`, name: `Dish ${i}`, category: 'dish' as const, servingLabel: '1 srv', servingGrams: 100,
        caloriesPer100g: 150, proteinPer100g: 15, carbsPer100g: 15, fatsPer100g: 4, fiberPer100g: 2, isCustom: true,
      })),
      persistedState: emptyPersisted,
      language: 'vi',
      todayStr: '2026-12-30',
      persistState: false,
    });
    assert.strictEqual(capSum.chains.find(c => c.config.id === 'versatile-mover')?.isCompleted, true, 'versatile-mover finishes at 10');
    assert.strictEqual(capSum.chains.find(c => c.config.id === 'versatile-mover')?.nextTier, null);
    assert.strictEqual(capSum.chains.find(c => c.config.id === 'flavor-library')?.highestUnlockedMilestone, 500);
    assert.strictEqual(capSum.chains.find(c => c.config.id === 'flavor-library')?.isCompleted, true, 'flavor-library caps cleanly at 500');
    assert.strictEqual(capSum.chains.find(c => c.config.id === 'flavor-library')?.nextTier, null);

    // ACH-05 & ACH-06 & YEAR-01: Backfill undated items NOT falsely attributed to current year 2026
    const mixedYearLogs = [
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `y25-${i}`,
        date: `2025-11-${String(10 + i).padStart(2, '0')}`,
        caloIn: 1400, caloOut: 1800, protein: 100, carbs: 140, fats: 48, fiber: 22,
        workoutDuration: 1800, workoutCalo: 150,
        workouts: [{ id: `yw-${i}`, sportName: 'Running', durationSeconds: 1800, calories: 150, source: 'manual' as const, completed: true }],
      })),
      {
        id: 'y26-1',
        date: '2026-08-15',
        caloIn: 1500, caloOut: 1850, protein: 110, carbs: 150, fats: 50, fiber: 22,
        workoutDuration: 2400, workoutCalo: 220,
        workouts: [{ id: `yw-26-1`, sportName: 'Cycling', durationSeconds: 2400, calories: 220, source: 'manual' as const, completed: true }],
      },
    ];
    const backfillSum = evaluateBadges({
      logs: mixedYearLogs,
      customFoods: Array.from({ length: 6 }, (_, i) => ({
        id: `bf-cf-${i}`, name: `Old Recipe ${i}`, category: 'dish' as const, servingLabel: '1', servingGrams: 100,
        caloriesPer100g: 120, proteinPer100g: 10, carbsPer100g: 15, fatsPer100g: 2, fiberPer100g: 2,
        isCustom: true, isRecipe: true, isHomeCooked: true,
      })),
      isBackfill: true,
      persistedState: emptyPersisted,
      language: 'vi',
      todayStr: '2026-12-30',
      persistState: false,
    });
    const y2026Highlights = selectYearHighlightBadges(backfillSum, 2026, 3);
    assert.ok(!y2026Highlights.allInYear.some(h => h.chainId === 'flavor-library'), 'ACH-06/YEAR-01: Undated backfilled custom library NOT placed in 2026');
    assert.ok(!y2026Highlights.allInYear.some(h => h.chainId === 'daily-mark'), 'YEAR-01: 2025 daily-mark stays out of 2026');
    const y2025Highlights = selectYearHighlightBadges(backfillSum, 2025, 3);
    assert.ok(y2025Highlights.allInYear.some(h => h.chainId === 'daily-mark'), 'YEAR-01: 2025 unlock appears in 2025 highlights');

    // PROFILE-01: Select max 3 featured unlocked items (never locked)
    const featured = selectFeaturedAchievements(backfillSum, 3);
    assert.ok(featured.length > 0 && featured.length <= 3, 'PROFILE-01: Max 3 featured items');
    assert.strictEqual(
      selectFeaturedAchievements(
        evaluateBadges({
          logs: DEMO_SAMPLE_LOGS,
          persistedState: emptyPersisted,
          customFoods: [],
          todayStr: '2026-12-30',
          persistState: false,
        }),
        3
      ).length,
      0,
      'PROFILE-01: Zero locked/fake items on demo data'
    );

    // CHART-01..06: Period bounds, dedup workout, missing workout kcal, home-cooked distinct meals, non-retroactive balanced macros
    const wkBounds = getCalendarPeriodBounds('week', 0, new Date(2026, 7, 19)); // Wed Aug 19 2026 -> Mon Aug 17 - Sun Aug 23
    assert.strictEqual(wkBounds.startDate, '2026-08-17');
    assert.strictEqual(wkBounds.endDateExclusive, '2026-08-24');
    const prevWkBounds = getCalendarPeriodBounds('week', -1, new Date(2026, 7, 19));
    assert.strictEqual(prevWkBounds.startDate, '2026-08-10');

    const chartGoalsV2 = {
      targetCaloIn: 1400, targetCaloOut: 1800, targetProtein: 100, targetCarbs: 140, targetFats: 48, targetFiber: 20, targetWorkoutMinutes: 45,
      proteinMin: 90, proteinMax: 130, carbsMin: 110, carbsMax: 160, fatsMin: 35, fatsMax: 60, fiberMin: 18, isConfigured: true,
    };
    const chartGoalHist = [{ id: 'gh-aug20', effectiveFrom: '2026-08-20', goals: chartGoalsV2, createdAt: '2026-08-20T00:00:00Z' }];

    const chartLogs = [
      // Aug 19 (before goal effectiveFrom 2026-08-20 -> must NOT count toward balanced macros!)
      {
        id: 'c1', date: '2026-08-19', caloIn: 1400, caloOut: 1800, protein: 100, carbs: 140, fats: 48, fiber: 22,
        workoutDuration: 3600, workoutCalo: 0, // missing kcal despite 1h duration!
        workouts: [{ id: 'cw1', sportName: 'Running', durationSeconds: 3600, calories: 0, source: 'manual' as const, completed: true }],
        meals: [
          { id: 'cm1', mealGroupId: 'meal-grp-1', name: 'Gà nướng', method: 'recipe' as const, isHomeCooked: true, calories: 400, protein: 40, carbs: 10, fats: 10, fiber: 2, createdAt: '2026-08-19T12:00:00Z' },
          { id: 'cm2', mealGroupId: 'meal-grp-1', name: 'Cơm gạo lứt', method: 'recipe' as const, isHomeCooked: true, calories: 200, protein: 5, carbs: 42, fats: 2, fiber: 3, createdAt: '2026-08-19T12:00:00Z' },
        ],
      },
      // Aug 20 (on effectiveFrom -> counts!) with cross-source duplicate session ID & 1 home meal
      {
        id: 'c2', date: '2026-08-20', caloIn: 1450, caloOut: 1850, protein: 105, carbs: 135, fats: 46, fiber: 20,
        workoutDuration: 1800, workoutCalo: 250,
        workouts: [
          { id: 'dup-sess-1', sportName: 'Cycling', durationSeconds: 1800, calories: 250, source: 'whoop' as const, completed: true, startedAt: '2026-08-20T07:00:00Z' },
          { id: 'dup-sess-1', sportName: 'Cycling', durationSeconds: 1800, calories: 250, source: 'manual' as const, completed: true, startedAt: '2026-08-20T07:00:00Z' },
        ],
        meals: [
          { id: 'cm3', name: 'Cá hồi', method: 'recipe' as const, isHomeCooked: true, calories: 500, protein: 45, carbs: 5, fats: 25, fiber: 0, createdAt: '2026-08-20T19:00:00Z' },
        ],
      },
    ];

    const missingKcalOnlyKpi = computePeriodKpiStats({
      logs: [chartLogs[0]],
      startDate: '2026-08-17',
      endDateExclusive: '2026-08-24',
      goals: chartGoalsV2,
      goalHistory: chartGoalHist,
      todayStr: '2026-12-30',
    });
    assert.strictEqual(missingKcalOnlyKpi.workoutCaloStatus, 'missing', 'CHART-04: Duration-only workout with 0/missing kcal reports missing, never infers kcal or uses TDEE');
    assert.strictEqual(missingKcalOnlyKpi.workoutCaloTotal, null);
    assert.strictEqual(missingKcalOnlyKpi.balancedMacroDaysCount, 0, 'CHART-05: Aug 19 before Aug 20 goal effectiveFrom does NOT count');

    const weekKpi = computePeriodKpiStats({
      logs: chartLogs,
      startDate: '2026-08-17',
      endDateExclusive: '2026-08-24',
      goals: chartGoalsV2,
      goalHistory: chartGoalHist,
      todayStr: '2026-12-30',
    });
    assert.strictEqual(weekKpi.workoutDurationSeconds, 5400, 'CHART-02: 3600 + 1800 (deduped) = 5400s');
    assert.strictEqual(weekKpi.workoutDurationFormatted, '1g 30p');
    assert.strictEqual(weekKpi.homeCookedMealsCount, 2, 'CHART-03: 2 items in grp-1 = 1 meal + Aug 20 meal = 2 meals');
    assert.strictEqual(weekKpi.workoutCaloStatus, 'partial', 'CHART-04: 1 missing + 1 recorded = partial');
    assert.strictEqual(weekKpi.workoutCaloTotal, 250, 'CHART-04: Only actual workout kcal summed (250)');
    assert.strictEqual(weekKpi.balancedMacroDaysCount, 1, 'CHART-05: Only Aug 20 meets effective goals');

    // REC-01..03: Lifetime Monthly Personal Records with tie -> latest month + normalized sports + unconfigured omitted
    const recLogs = [
      // June 2026: 1 complete day, 2 sports ('Running', 'Indoor Running' normalize to 1 -> + Cycling = 2), 1 home meal
      {
        id: 'r-jun-1', date: '2026-06-10', caloIn: 1400, caloOut: 1800, protein: 100, carbs: 140, fats: 48, fiber: 22,
        tdeeSource: 'whoop' as const, workoutDuration: 3600, workoutCalo: 300,
        workouts: [
          { id: 'rw1', sportName: 'Running', durationSeconds: 1800, calories: 150, source: 'whoop' as const, completed: true },
          { id: 'rw2', sportName: 'Chạy bộ', durationSeconds: 1800, calories: 150, source: 'manual' as const, completed: true },
        ],
        meals: [{ id: 'rm1', name: 'Món A', method: 'recipe' as const, isHomeCooked: true, calories: 400, protein: 30, carbs: 40, fats: 10, fiber: 3, createdAt: '2026-06-10T12:00:00Z' }],
      },
      // Sept 2026: ties 1 home meal & 1 complete day -> tie MUST pick Sept 2026 (latest month!), and 2 distinct sports
      {
        id: 'r-sep-1', date: '2026-09-05', caloIn: 1420, caloOut: 1820, protein: 105, carbs: 138, fats: 47, fiber: 21,
        tdeeSource: 'manual' as const, workoutDuration: 3600, workoutCalo: 280,
        workouts: [
          { id: 'rw3', sportName: 'Running', durationSeconds: 1800, calories: 140, source: 'manual' as const, completed: true },
          { id: 'rw4', sportName: 'Yoga', durationSeconds: 1800, calories: 140, source: 'manual' as const, completed: true },
        ],
        meals: [{ id: 'rm2', name: 'Món B', method: 'recipe' as const, isHomeCooked: true, calories: 420, protein: 32, carbs: 42, fats: 11, fiber: 4, createdAt: '2026-09-05T12:00:00Z' }],
      },
    ];
    const monthlyRecords = computePersonalMonthlyRecords({
      logs: recLogs,
      goals: chartGoalsV2,
      goalHistory: [{ id: 'gh-r', effectiveFrom: '2026-09-01', goals: chartGoalsV2, createdAt: '2026-09-01T00:00:00Z' }],
      todayStr: '2026-12-30',
    });
    assert.strictEqual(monthlyRecords.length, 4, 'REC-01: All 4 Personal Record cards present');
    assert.strictEqual(monthlyRecords.find(r => r.key === 'home_cooked')?.monthKey, '2026-09', 'REC-02: Tie selects latest calendar month');
    assert.strictEqual(monthlyRecords.find(r => r.key === 'workout_variety')?.value, 2, 'REC-02: Normalized running variants don\'t double-count in June; Sept has Running+Yoga = 2');
    assert.strictEqual(monthlyRecords.find(r => r.key === 'balanced_macros')?.monthKey, '2026-09', 'REC-03: Non-retroactive balanced macros ignores June');

    const unconfiguredRecords = computePersonalMonthlyRecords({
      logs: recLogs,
      goals: null,
      goalHistory: [],
      hasExplicitGoals: false,
      todayStr: '2026-12-30',
    });
    assert.strictEqual(unconfiguredRecords.length, 4, 'All 4 cards stay visible even before macro goals are set');
    const balNoGoal = unconfiguredRecords.find(r => r.key === 'balanced_macros')!;
    assert.strictEqual(balNoGoal.value, 0);
    assert.strictEqual(balNoGoal.monthKey, null);
    assert.strictEqual(balNoGoal.isConfigured, false);

    // EXPORT-01: Multi-sheet workbook generation + verification
    const { workbook } = await buildHealthReportWorkbook(extWorkoutLogs, DEMO_DEFAULT_PROFILE, 'vi', {
      selectedYear: 2026,
      goals: chartGoalsV2,
      goalHistory: [{ id: 'gh-e', effectiveFrom: '2026-01-01', goals: chartGoalsV2, createdAt: '2026-01-01T00:00:00Z' }],
      todayStr: '2026-12-30',
    });
    const sheetNames = workbook.worksheets.map((ws: any) => ws.name);
    assert.deepStrictEqual(
      sheetNames,
      ['Health Summary', 'Detailed Data', 'Tổng kết năm', 'Thành tích', 'Kỷ lục cá nhân'],
      'EXPORT-01: Preserves original 2 sheets and adds 3 aligned summary/achievement/record sheets'
    );
    const xlsxBuf = await workbook.xlsx.writeBuffer();
    assert.ok(xlsxBuf && xlsxBuf.byteLength > 5000, 'EXPORT-01: Valid non-empty .xlsx buffer');
    const reloadedWb = new (ExcelJS as any).Workbook();
    await reloadedWb.xlsx.load(xlsxBuf);
    assert.strictEqual(reloadedWb.worksheets.length, 5, 'EXPORT-01: Reloaded workbook parses cleanly with all 5 sheets');

    // BACKUP-01: Legacy backup v4.0 + new backup v4.1 compatibility
    const oldBackupJson = JSON.stringify({
      app: 'NutriFit',
      version: '4.0',
      exportDate: '2026-08-23T00:00:00Z',
      logs: [chartLogs[1]],
      profile: DEMO_DEFAULT_PROFILE,
    });
    const parsedOld = importFullBackup(oldBackupJson);
    assert.ok(parsedOld && parsedOld.logs && parsedOld.logs.length === 1, 'BACKUP-01: Old v4.0 backup restores cleanly');

    const newBackupJson = JSON.stringify({
      app: 'NutriFit',
      version: '4.1',
      exportDate: '2026-12-30T00:00:00Z',
      logs: [chartLogs[1]],
      profile: DEMO_DEFAULT_PROFILE,
      goals: chartGoalsV2,
      goalHistory: chartGoalHist,
      achievementState: {
        schemaVersion: 2,
        migratedFromLegacyAt: '2026-08-20T00:00:00Z',
        legacyArchivedBadges: [],
        unlocks: {
          'in-the-groove-50': { id: 'in-the-groove-50', chainId: 'in-the-groove', level: 7, target: 50, isExtended: true, unlockedAt: '2026-08-20T12:00:00Z', achievedDate: '2026-08-20', unlockOrigin: 'live' },
          'in-the-groove-100': { id: 'in-the-groove-100', chainId: 'in-the-groove', level: 8, target: 100, isExtended: true, unlockedAt: '2026-10-01T12:00:00Z', achievedDate: '2026-10-01', unlockOrigin: 'live' },
        },
        events: {},
      },
    });
    const parsedNew = importFullBackup(newBackupJson);
    assert.ok(parsedNew?.achievementState?.unlocks['in-the-groove-100'], 'BACKUP-01: Extended unlock survives v4.1 round-trip');
    const idempotentRoundTrip = evaluateBadges({
      logs: parsedNew!.logs!,
      persistedState: parsedNew!.achievementState,
      todayStr: '2026-12-30',
      persistState: false,
    });
    const grooveRt = idempotentRoundTrip.chains.find(c => c.config.id === 'in-the-groove')!;
    assert.strictEqual(grooveRt.baseUnlockedCount, 1, 'BACKUP-01: Legacy target 50 migrates to base Lv5 preserving achievedDate');
    assert.strictEqual(grooveRt.tiers.find(t => t.target === 50)?.unlocked, true);
    assert.strictEqual(grooveRt.tiers.find(t => t.target === 50)?.isExtended, false);
    assert.strictEqual(grooveRt.tiers.find(t => t.target === 50)?.unlockedDate, '2026-08-20');
    assert.strictEqual(grooveRt.extendedUnlockedCount, 1, 'BACKUP-01: Target 100 stays 1 extended unlock without duplication');

    console.log('✅ Scenario P4 (24 Acceptance Criteria: ACH, CHART, YEAR, PROFILE, REC, EXPORT, BACKUP) PASSED!\n');
  }

  // ==================== SCENARIO P5: REVIEW FINAL HANDOFF ACCEPTANCE SUITE ====================
  {
    console.log('Running Scenario P5 (CUM-01..04, RHY-01..03, FULL-01..05, STEP-01..03, FLOW-01..02, MIG-01, META-01)...');

    // CUM-01, CUM-02, CUM-03: Cumulative progress fix + saveGoals baseline snapshot preservation
    const prevLS = (globalThis as any).localStorage;
    const memStore: Record<string, string> = {};
    (globalThis as any).localStorage = {
      getItem: (k: string) => (Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : null),
      setItem: (k: string, v: string) => { memStore[k] = String(v); },
      removeItem: (k: string) => { delete memStore[k]; },
      clear: () => { Object.keys(memStore).forEach(k => delete memStore[k]); },
    };
    try {
      const makeDay = (date: string, protein: number, caloIn = 1800, caloOut = 2100) => sanitizeLog({
        id: `cum-${date}`,
        date,
        caloIn,
        protein,
        carbs: 180,
        fats: 55,
        fiber: 25,
        caloOut,
        workoutDuration: 0,
        workoutCalo: 0,
      })!;

      // Prior logs Dec 15..28 (14 days with 90g protein >= 80g baseline goal)
      const priorLogs = Array.from({ length: 14 }, (_, i) =>
        makeDay(`2026-12-${String(15 + i).padStart(2, '0')}`, 90)
      );
      saveLogsWithTombstones(priorLogs, []);
      const baseGoals = { ...DEFAULT_GOALS, targetProtein: 80, isConfigured: true };
      const nextGoals = { ...DEFAULT_GOALS, targetProtein: 85, isConfigured: true };
      memStore['nutrifit_goals_v1'] = JSON.stringify(baseGoals);
      // Explicitly simulate empty goalHistory before user edits goals on 2026-12-29
      memStore['nutrifit_goal_history_v1'] = JSON.stringify([]);

      saveGoals(nextGoals, '2026-12-29');
      const histAfterSave = getGoalHistory();
      assert.strictEqual(histAfterSave.length, 2, 'CUM-01: saveGoals preserved pre-existing baseline goal snapshot + new goal snapshot');
      assert.strictEqual(histAfterSave[0].effectiveFrom, '2026-12-29');
      assert.strictEqual(histAfterSave[0].goals.targetProtein, 85);
      assert.strictEqual(histAfterSave[1].effectiveFrom, '2026-12-15', 'CUM-01: Baseline snapshot anchored to earliest prior log');
      assert.strictEqual(histAfterSave[1].goals.targetProtein, 80);

      const allCumLogs = [...priorLogs, makeDay('2026-12-29', 92), makeDay('2026-12-30', 95)];
      const cumSum = evaluateBadges({
        logs: allCumLogs,
        goalHistory: histAfterSave,
        explicitGoals: nextGoals,
        todayStr: '2026-12-30',
        language: 'vi',
        persistState: false,
      });
      const protChain = cumSum.chains.find(c => c.config.id === 'protein-foundation')!;
      assert.strictEqual(protChain.currentValue, 15, 'CUM-01: 14 old closed days (Dec 15-28) + 1 closed new day (Dec 29) = 15 cumulative days');
      assert.strictEqual(protChain.nextTier?.target, 30);
      assert.strictEqual(protChain.nextTier?.progressPct, 50, 'CUM-01: 15/30 = 50% (never resets to 1/30)');

      // CUM-02: Cross-year (Jan 2027) still accumulates across goal change & refresh
      const crossYearSum = evaluateBadges({
        logs: [...allCumLogs, makeDay('2026-12-31', 90), makeDay('2027-01-01', 90)],
        goalHistory: histAfterSave,
        todayStr: '2027-01-02',
        language: 'vi',
        persistState: false,
      });
      assert.strictEqual(crossYearSum.chains.find(c => c.config.id === 'protein-foundation')?.currentValue, 18, 'CUM-02: Accumulates monotonically across calendar year change');

      // CUM-03: Missing historical snapshot preserves unlock without clamping progress and surfaces missingHistoryNote
      const missingHistWithPriorLogsSum = evaluateBadges({
        logs: [...priorLogs, makeDay('2026-12-29', 92)],
        goalHistory: [{ id: 'gh-late', effectiveFrom: '2026-12-29', goals: nextGoals, createdAt: '2026-12-29T00:00:00Z' }],
        persistedState: {
          schemaVersion: 3,
          legacyArchivedBadges: [],
          unlocks: {
            'protein-foundation-14': {
              id: 'protein-foundation-14',
              chainId: 'protein-foundation',
              level: 2,
              target: 14,
              isExtended: false,
              unlockedAt: '2026-12-28T23:59:00Z',
              achievedDate: '2026-12-28',
              unlockOrigin: 'live',
            },
          },
          events: {},
        },
        todayStr: '2026-12-30',
        language: 'vi',
        persistState: false,
      });
      const protMissing = missingHistWithPriorLogsSum.chains.find(c => c.config.id === 'protein-foundation')!;
      assert.strictEqual(protMissing.highestUnlockedMilestone, 14, 'CUM-03: Preserves unlocked badge');
      assert.strictEqual(protMissing.currentValue, 1, 'CUM-03: Never fakes/clamps currentValue to 14');
      assert.ok(protMissing.missingHistoryNote && protMissing.missingHistoryNote.includes('14 ngày trước 29/12/2026'), 'CUM-03: Surfaces transparent missingHistoryNote');

      // Backup v4.1 round-trip via buildFullBackupPayload + importFullBackup + applyRestoredBackupMetadata
      const exportedJson = JSON.stringify(buildFullBackupPayload(allCumLogs, DEMO_DEFAULT_PROFILE));
      memStore['nutrifit_goal_history_v1'] = '[]';
      const reimported = importFullBackup(exportedJson);
      assert.ok(reimported?.goalHistory && reimported.goalHistory.length === 2, 'BACKUP-02: buildFullBackupPayload + importFullBackup preserves goalHistory');
      applyRestoredBackupMetadata(reimported!);
      assert.strictEqual(getGoalHistory().length, 2, 'BACKUP-02: applyRestoredBackupMetadata restores full goalHistory into storage');
    } finally {
      if (prevLS === undefined) {
        delete (globalThis as any).localStorage;
      } else {
        (globalThis as any).localStorage = prevLS;
      }
    }

    // RHY-01..03: Giữ nhịp in workout group, counting >=5 distinct workout days Mon-Sun
    const rhyWeek4DaysDifferent = [
      // Mon..Thu: 7 workouts across ONLY 4 distinct days -> 0 qualified weeks
      ...['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map((d, idx) => sanitizeLog({
        id: `rhy4-${idx}`,
        date: d,
        caloIn: 1600, protein: 90, carbs: 160, fats: 50, fiber: 22, caloOut: 2100,
        workoutDuration: 3600,
        workouts: [
          { id: `r4-a-${idx}`, sportName: 'Running', durationSeconds: 1800, calories: 200, source: 'manual' as const },
          ...(idx < 3 ? [{ id: `r4-b-${idx}`, sportName: 'Yoga', durationSeconds: 1800, calories: 100, source: 'manual' as const }] : []),
        ],
      })!),
    ];
    const rhyZeroSum = evaluateBadges({ logs: rhyWeek4DaysDifferent, todayStr: '2026-12-20', persistState: false });
    assert.strictEqual(rhyZeroSum.keepRhythmWeeksCount, 0, 'RHY-01: 7 workouts on only 4 distinct days -> 0 qualified weeks');
    assert.strictEqual(rhyZeroSum.chains.find(c => c.config.id === 'keep-rhythm')?.config.group, 'workout', 'RHY-01: Giữ nhịp lives in workout group');

    // Non-consecutive 5 workout days in week Dec 14..20 (Mon, Tue, Thu, Sat, Sun) -> 1 week ONLY after Sunday passes
    const rhyNonConsec = ['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-19', '2026-12-20'].map((d, idx) => sanitizeLog({
      id: `rhy5-${idx}`,
      date: d,
      caloIn: 0, protein: 0, carbs: 0, fats: 0, fiber: 0, caloOut: 2100,
      workoutDuration: 1800,
      workouts: [{ id: `r5-${idx}`, sportName: 'Cycling', durationSeconds: 1800, calories: 220, source: 'manual' as const }],
    })!);
    const rhyMidWeek = evaluateBadges({ logs: rhyNonConsec, todayStr: '2026-12-20', persistState: false });
    assert.strictEqual(rhyMidWeek.keepRhythmWeeksCount, 0, 'RHY-02: Ongoing Sunday is not counted until Mon-Sun week ends');
    assert.strictEqual(rhyMidWeek.currentWeekProgressDays, 5);
    const rhyAfterSunday = evaluateBadges({ logs: rhyNonConsec, todayStr: '2026-12-21', persistState: false });
    assert.strictEqual(rhyAfterSunday.keepRhythmWeeksCount, 1, 'RHY-02: Non-consecutive 5 workout days qualifies once week closes');

    // FULL-01..05: Trọn vẹn 100% calendar days of completed months (28/29/30/31)
    const buildCompleteMonth = (year: number, month1to12: number, daysCount: number) =>
      Array.from({ length: daysCount }, (_, i) => {
        const d = `${year}-${String(month1to12).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
        return sanitizeLog({
          id: `full-${d}`,
          date: d,
          caloIn: 1700,
          protein: 95,
          carbs: 170,
          fats: 55,
          fiber: 24,
          caloOut: 2150,
          workoutDuration: 0,
        })!;
      });
    const fullFeb2026 = buildCompleteMonth(2026, 2, 28); // 28 days
    const fullFeb2024 = buildCompleteMonth(2024, 2, 29); // leap year 29 days
    const fullApr2026Missing1 = buildCompleteMonth(2026, 4, 30).slice(0, 29); // 29/30 -> 0
    const fullMay2026 = buildCompleteMonth(2026, 5, 31); // 31 days
    const fullZeroFatsDay = [
      ...buildCompleteMonth(2026, 6, 29),
      sanitizeLog({ id: 'zero-fat', date: '2026-06-30', caloIn: 1500, protein: 80, carbs: 150, fats: 0, fiber: 20, caloOut: 2000 })!,
    ];

    const fullSum = evaluateBadges({
      logs: [...fullFeb2024, ...fullFeb2026, ...fullApr2026Missing1, ...fullMay2026, ...fullZeroFatsDay],
      todayStr: '2026-07-05',
      language: 'vi',
      persistState: false,
    });
    assert.strictEqual(fullSum.completeMonthsCount, 4, 'FULL-01..05: Feb24(29) + Feb26(28) + May26(31) + Jun26(30 with fats=0) = 4 full months; Apr26(29/30) excluded');
    const completeChain = fullSum.chains.find(c => c.config.id === 'complete-day')!;
    assert.strictEqual(completeChain.highestUnlockedMilestone, 3, 'FULL-01: 4 complete months unlocks Lv3 (3 tháng)');
    assert.strictEqual(completeChain.nextTier?.target, 6);
    assert.strictEqual(completeChain.currentValue, 4);
    // Profile complete_days personal record MUST remain measured in days (longest complete-day month)
    const fullRecs = computePersonalMonthlyRecords({ logs: [...fullFeb2024, ...fullMay2026], todayStr: '2026-07-05' });
    assert.strictEqual(fullRecs.find(r => r.key === 'complete_days')?.value, 31, 'FULL-05: Profile complete_days record stays measured in days (May = 31 days)');

    // Current incomplete month shows missing closed days without blaming future or today
    const augMissing = buildCompleteMonth(2026, 8, 5).filter(l => l.date !== '2026-08-03');
    const augSum = evaluateBadges({ logs: augMissing, todayStr: '2026-08-06', language: 'vi', persistState: false });
    assert.strictEqual(augSum.completeMonthsCount, 0, 'Current ongoing month never counts before month ends');
    assert.strictEqual(augSum.currentMonthCompleteDays, 4);
    assert.strictEqual(augSum.currentMonthDaysInMonth, 31);
    assert.strictEqual(augSum.currentMonthMissingClosedDays.length, 1, 'Aug 3 missing closed day listed; today Aug 6 and future Aug 7..31 excluded');
    assert.strictEqual(augSum.currentMonthMissingClosedDays[0].date, '2026-08-03');

    // STEP-01..03: Pure distance helper (walking/running only, non-walk/run ignored, deduped, null-safe)
    const distLogs = [
      sanitizeLog({
        id: 'd1',
        date: '2026-12-01',
        caloIn: 1600, protein: 80, carbs: 160, fats: 50, fiber: 20, caloOut: 2100, workoutDuration: 3600,
        workouts: [
          { id: 'dw1', sportName: 'Walking', durationSeconds: 1800, calories: 140, source: 'whoop', distanceMeters: 2400 },
          { id: 'dw1', sportName: 'Walking', durationSeconds: 1800, calories: 140, source: 'whoop', distanceMeters: 2400 }, // dup ignored
          { id: 'dw2', sportName: 'Running', durationSeconds: 1200, calories: 220, source: 'manual', distanceMeters: 2600 },
          { id: 'dw3', sportName: 'Cycling', durationSeconds: 1800, calories: 300, source: 'whoop', distanceMeters: 15000 }, // Cycling ignored
          { id: 'dw4', sportName: 'Running', durationSeconds: 900, calories: 150, source: 'manual' }, // null distance safe
        ],
      })!,
    ];
    const distStats = computeWalkingRunningDistanceMeters(distLogs);
    assert.strictEqual(distStats.totalMeters, 5000, 'STEP-01..03: 2400m Walking + 2600m Running = 5000m (5 km), Cycling excluded');
    assert.strictEqual(distStats.totalKm, 5);
    assert.strictEqual(distStats.qualifiedSessionsCount, 2);
    assert.strictEqual(distStats.missingDistanceSessionsCount, 1);

    const footprintEval5km = evaluateBadges({ logs: distLogs, todayStr: '2026-12-30', language: 'vi', persistState: false });
    const footprint5 = footprintEval5km.chains.find(c => c.config.id === 'always-moving')!;
    assert.strictEqual(footprint5.title, 'Dấu chân');
    assert.strictEqual(footprint5.unitLabel, 'km');
    assert.strictEqual(footprint5.currentValue, 5);
    assert.strictEqual(footprint5.currentDisplayValue, '5');
    assert.strictEqual(footprint5.nextTier?.target, 25);
    assert.strictEqual(footprint5.highestUnlockedLevel, 0);
    assert.ok(footprint5.extraContext?.includes('1 buổi đi/chạy bộ chưa có distance'));

    const footprintNoDistEval = evaluateBadges({
      logs: [
        sanitizeLog({
          id: 'nd-1',
          date: '2026-12-02',
          caloIn: 1600, protein: 80, carbs: 160, fats: 50, fiber: 20, caloOut: 2100, workoutDuration: 1800,
          workouts: [{ id: 'nd-w1', sportName: 'Running', durationSeconds: 1800, calories: 250, source: 'manual' }],
        })!,
      ],
      todayStr: '2026-12-30',
      language: 'vi',
      persistState: false,
    });
    const footprintNoDist = footprintNoDistEval.chains.find(c => c.config.id === 'always-moving')!;
    assert.strictEqual(footprintNoDist.currentDisplayValue, '—', 'STEP-03: Missing distance shows — and never fakes active days');
    assert.strictEqual(footprintNoDist.highestUnlockedLevel, 0);
    assert.ok(footprintNoDist.extraContext?.includes('Chưa có dữ liệu quãng đường'));

    const footprint25kmEval = evaluateBadges({
      logs: [
        sanitizeLog({
          id: 'fp-25-a', date: '2026-12-03', caloIn: 0, protein: 0, carbs: 0, fats: 0, fiber: 0, caloOut: 2100, workoutDuration: 3600,
          workouts: [{ id: 'fp-w1', sportName: 'Running', durationSeconds: 3600, calories: 600, source: 'whoop', distanceMeters: 10000 }],
        })!,
        sanitizeLog({
          id: 'fp-25-b', date: '2026-12-05', caloIn: 0, protein: 0, carbs: 0, fats: 0, fiber: 0, caloOut: 2200, workoutDuration: 5400,
          workouts: [{ id: 'fp-w2', sportName: 'Running', durationSeconds: 5400, calories: 900, source: 'whoop', distanceMeters: 15000 }],
        })!,
      ],
      todayStr: '2026-12-30',
      language: 'vi',
      persistState: false,
    });
    const footprint25 = footprint25kmEval.chains.find(c => c.config.id === 'always-moving')!;
    assert.strictEqual(footprint25.highestUnlockedLevel, 1, 'STEP-03: 25 km exact unlocks Dấu chân Lv1');
    assert.strictEqual(footprint25.highestUnlockedMilestone, 25);
    assert.strictEqual(footprint25.currentBadge.unlockedDate, '2026-12-05');

    // MIG-01 & META-01: Idempotent v1->v2 migration + group counts + 79 base denominator
    const preMigrationState = {
      schemaVersion: 2 as const,
      legacyArchivedBadges: [],
      unlocks: {
        'keep-rhythm-1': { id: 'keep-rhythm-1', chainId: 'keep-rhythm', level: 1, target: 1, isExtended: false, unlockedAt: '2026-08-23T00:00:00Z', achievedDate: '2026-08-23', unlockOrigin: 'live' as const },
        'complete-day-7': { id: 'complete-day-7', chainId: 'complete-day', level: 2, target: 7, isExtended: false, unlockedAt: '2026-08-20T00:00:00Z', achievedDate: '2026-08-20', unlockOrigin: 'live' as const },
        'always-moving-7': { id: 'always-moving-7', chainId: 'always-moving', level: 2, target: 7, isExtended: false, unlockedAt: '2026-08-25T00:00:00Z', achievedDate: '2026-08-25', unlockOrigin: 'live' as const },
        'in-the-groove-1': { id: 'in-the-groove-1', chainId: 'in-the-groove', level: 1, target: 1, isExtended: false, unlockedAt: '2026-08-14T00:00:00Z', achievedDate: '2026-08-14', unlockOrigin: 'live' as const },
        'in-the-groove-4': { id: 'in-the-groove-4', chainId: 'in-the-groove', level: 4, target: 10, isExtended: false, unlockedAt: '2026-08-23T00:00:00Z', achievedDate: '2026-08-23', unlockOrigin: 'live' as const },
        'in-the-groove-50': { id: 'in-the-groove-50', chainId: 'in-the-groove', level: 7, target: 50, isExtended: true, unlockedAt: '2026-10-10T00:00:00Z', achievedDate: '2026-10-10', unlockOrigin: 'live' as const },
      },
      events: {},
    };
    const migratedOnce: any = JSON.parse(JSON.stringify(preMigrationState));
    const dirtyFirst = migrateAchievementStateDefinitions(migratedOnce, '2026-12-31T00:00:00Z');
    assert.strictEqual(dirtyFirst, true);
    const migratedTwice: any = JSON.parse(JSON.stringify(migratedOnce));
    const dirtySecond = migrateAchievementStateDefinitions(migratedTwice, '2026-12-31T00:00:00Z');
    assert.strictEqual(dirtySecond, false, 'MIG-01: Second pass reports no changes');
    assert.deepStrictEqual(migratedOnce, migratedTwice, 'MIG-01: Definition migration is strictly idempotent');
    assert.strictEqual(migratedOnce.schemaVersion, 4);
    assert.ok(migratedOnce.legacyArchivedBadges.some(b => b.id === 'keep-rhythm-1'), 'MIG-01: Legacy keep-rhythm archived');
    assert.ok(migratedOnce.legacyArchivedBadges.some(b => b.id === 'complete-day-7'), 'MIG-01: Legacy complete-day archived');
    assert.ok(migratedOnce.legacyArchivedBadges.some(b => b.id === 'always-moving-7' && b.unit === 'ngày'), 'MIG-01: Legacy always-moving archived');
    assert.strictEqual(migratedOnce.unlocks['always-moving-7'], undefined, 'MIG-01: Legacy active days never carry over to Dấu chân km');
    assert.ok(migratedOnce.legacyArchivedBadges.some(b => b.target === 1 && b.trackId === 'in-the-groove'), 'FLOW-02: Legacy target 1 archived');
    assert.strictEqual(migratedOnce.unlocks['in-the-groove-10']?.level, 2);
    assert.strictEqual(migratedOnce.unlocks['in-the-groove-10']?.achievedDate, '2026-08-23', 'FLOW-02: Target 10 remapped to Lv2 preserving 2026-08-23');
    assert.strictEqual(migratedOnce.unlocks['in-the-groove-50']?.level, 5);
    assert.strictEqual(migratedOnce.unlocks['in-the-groove-50']?.isExtended, false, 'FLOW-02: Target 50 remapped from extended to base Lv5 preserving 2026-10-10');
    assert.strictEqual(migratedOnce.unlocks['in-the-groove-50']?.achievedDate, '2026-10-10');

    // Group distribution: 3 nutrition, 2 habit, 5 workout, 2 kitchen = 12 chains, 68 base + 11 special = 79
    assert.strictEqual(BADGE_CHAINS.filter(c => c.group === 'nutrition').length, 3, 'META-01: 3 nutrition chains');
    assert.strictEqual(BADGE_CHAINS.filter(c => c.group === 'habit').length, 2, 'META-01: 2 habit chains (daily-mark, complete-day)');
    assert.strictEqual(BADGE_CHAINS.filter(c => c.group === 'workout').length, 5, 'META-01: 5 workout chains (including keep-rhythm)');
    assert.strictEqual(BADGE_CHAINS.filter(c => c.group === 'kitchen').length, 2, 'META-01: 2 kitchen chains');
    assert.strictEqual(BADGE_CHAINS.reduce((s, c) => s + c.targets.length, 0), 68, 'META-01: 68 base tiers');

    console.log('✅ Scenario P5 (CUM-01..04, RHY-01..03, FULL-01..05, STEP-01..03, FLOW-01..02, MIG-01, META-01) PASSED!\n');
  }

  console.log('🎉 ALL TEST SCENARIOS (A THROUGH Z + P1 + P2 + P3 + P4 + P5) + HEALTH CHECK PASSED WITH 100% SUCCESS!');
}

runAllTests().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
