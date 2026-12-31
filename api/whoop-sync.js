// Vercel Serverless Function for fetching WHOOP Physiological Cycles & Workouts (API v2)
// Converts WHOOP kilojoules to kcal (kJ / 4.184) and aggregates daily workout duration & burn.

import {
  parseCookies,
  encryptCookiePayload,
  decryptCookiePayload,
  isHttpsRequest,
  buildCookieString,
  appendSetCookie,
} from './sessionCrypto.js';
import {
  getWhoopOAuthConfig,
  WHOOP_SESSION_COOKIE,
  WHOOP_COOKIE_SALT,
  WHOOP_TOKEN_URL,
} from './whoop-auth.js';

const WHOOP_CYCLE_URL = 'https://api.prod.whoop.com/developer/v2/cycle';
const WHOOP_WORKOUT_URL = 'https://api.prod.whoop.com/developer/v2/activity/workout';
const KJ_PER_KCAL = 4.184;

function parseTimezoneOffsetMinutes(offsetStr) {
  if (!offsetStr || typeof offsetStr !== 'string') return 7 * 60; // default VN +07:00
  const m = offsetStr.trim().match(/^([+-])(\d{2}):(\d{2})$/);
  if (!m) return 7 * 60;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (parseInt(m[2], 10) * 60 + parseInt(m[3], 10));
}

function toLocalDateString(isoTimestamp, offsetStr, shiftHours = 0) {
  const ms = new Date(isoTimestamp).getTime();
  if (isNaN(ms)) return null;
  const offsetMin = parseTimezoneOffsetMinutes(offsetStr);
  const shifted = new Date(ms + offsetMin * 60_000 + shiftHours * 3600_000);
  const y = shifted.getUTCFullYear();
  const mo = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

export function aggregateWhoopRecords(cycles = [], workouts = []) {
  const dayMap = new Map();

  const ensureDay = (date) => {
    if (!dayMap.has(date)) {
      dayMap.set(date, {
        date,
        caloOut: 0,
        steps: undefined,
        workoutDuration: 0,
        workoutCalo: 0,
        workoutCount: 0,
        sports: [],
        workouts: [],
      });
    }
    return dayMap.get(date);
  };

  for (const cycle of cycles) {
    if (!cycle || !cycle.start) continue;
    // Physiological cycle spans sleep -> awake day -> next bedtime.
    // If ended: subtract 4h from end timestamp so late bedtimes (e.g. 00:45 AM) stay on the awake day.
    // If ongoing (end === null): add 12h to start timestamp (bedtime + 12h = daytime of that cycle).
    const date = cycle.end
      ? toLocalDateString(cycle.end, cycle.timezone_offset, -4)
      : toLocalDateString(cycle.start, cycle.timezone_offset, 12);
    if (!date) continue;

    const kj = Number(cycle.score?.kilojoule);
    if (kj > 0) {
      const entry = ensureDay(date);
      const kcal = Math.round(kj / KJ_PER_KCAL);
      if (kcal > entry.caloOut) {
        entry.caloOut = kcal;
      }
    }

    const rawSteps = cycle.step_count ?? cycle.score?.step_count;
    const parsedSteps =
      rawSteps !== null && rawSteps !== undefined && Number.isFinite(Number(rawSteps)) && Number(rawSteps) >= 0
        ? Math.round(Number(rawSteps))
        : null;
    if (parsedSteps !== null) {
      const entry = ensureDay(date);
      if (entry.steps === undefined || parsedSteps > entry.steps) {
        entry.steps = parsedSteps;
      }
    }
  }

  for (const w of workouts) {
    if (!w || !w.start || !w.end) continue;
    const date = toLocalDateString(w.start, w.timezone_offset, 0);
    if (!date) continue;

    const startMs = new Date(w.start).getTime();
    const endMs = new Date(w.end).getTime();
    const durationSec = Math.max(0, Math.round((endMs - startMs) / 1000));
    const kj = Number(w.score?.kilojoule) || 0;
    const burnKcal = kj > 0 ? Math.round(kj / KJ_PER_KCAL) : 0;
    const rawDistMeters = Number(w.score?.distance_meter);
    const distanceMeters =
      Number.isFinite(rawDistMeters) && rawDistMeters > 0 ? rawDistMeters : undefined;

    const entry = ensureDay(date);
    entry.workoutDuration += durationSec;
    entry.workoutCalo += burnKcal;
    entry.workoutCount += 1;
    if (w.sport_name && !entry.sports.includes(w.sport_name)) {
      entry.sports.push(w.sport_name);
    }
    if (durationSec > 0) {
      const stableId = w.id ? `whoop-${String(w.id)}` : `whoop-${date}-${w.start}`;
      if (!entry.workouts.some(existingWo => existingWo.id === stableId)) {
        entry.workouts.push({
          id: stableId,
          sportName: w.sport_name || 'Workout',
          durationSeconds: durationSec,
          calories: burnKcal,
          ...(distanceMeters !== undefined ? { distanceMeters } : {}),
          source: 'whoop',
          startedAt: w.start,
          completed: true,
        });
      }
    }
  }

  return Array.from(dayMap.values()).sort((a, b) => b.date.localeCompare(a.date));
}

async function refreshWhoopToken(fetchImpl, config, session) {
  if (!session.refreshToken) {
    return { error: 'Phiên WHOOP hết hạn và không có refresh token.', needsReauth: true };
  }

  const res = await fetchImpl(WHOOP_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: session.refreshToken,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      scope: 'offline',
    }).toString(),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.access_token) {
    return {
      error: json?.error_description || json?.error || 'Phiên WHOOP đã hết hạn. Vui lòng đăng nhập lại.',
      needsReauth: true,
    };
  }

  const expiresInMs = (Number(json.expires_in) || 3600) * 1000;
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token || session.refreshToken,
    expiresAt: Date.now() + expiresInMs,
  };
}

async function fetchPaginatedWhoopCollection(fetchImpl, baseUrl, accessToken, startIso, endIso, maxPages = 4) {
  const allRecords = [];
  let nextToken = null;

  for (let page = 0; page < maxPages; page++) {
    const url = new URL(baseUrl);
    url.searchParams.set('limit', '25');
    if (startIso) url.searchParams.set('start', startIso);
    if (endIso) url.searchParams.set('end', endIso);
    if (nextToken) url.searchParams.set('nextToken', nextToken);

    const res = await fetchImpl(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (res.status === 401) {
      return { unauthorized: true };
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { error: `WHOOP API error (${res.status}): ${txt || res.statusText}` };
    }

    const json = await res.json().catch(() => ({ records: [] }));
    if (Array.isArray(json.records)) {
      allRecords.push(...json.records);
    }

    if (!json.next_token) break;
    nextToken = json.next_token;
  }

  return { records: allRecords };
}

export function createWhoopSyncHandler(deps = {}) {
  const fetchImpl = deps.fetchImpl || globalThis.fetch;

  return async function handler(req, res) {
    if (res.setHeader) {
      res.setHeader('Cache-Control', 'no-store');
    }

    if (req.method !== 'GET') {
      return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

    const config = getWhoopOAuthConfig(deps.config);
    if (!config.configured) {
      return res.status(503).json({
        success: false,
        configured: false,
        error: 'Chưa cấu hình WHOOP_CLIENT_ID và WHOOP_CLIENT_SECRET trên Vercel.',
      });
    }

    const cookies = parseCookies(req.headers?.cookie);
    const secureCookie = isHttpsRequest(req);
    let session = decryptCookiePayload(
      cookies[WHOOP_SESSION_COOKIE],
      config.cookieSecret,
      WHOOP_COOKIE_SALT
    );

    if (!session || (!session.accessToken && !session.refreshToken)) {
      return res.status(401).json({
        success: false,
        needsReauth: true,
        error: 'Chưa kết nối tài khoản WHOOP.',
      });
    }

    let accessToken = session.accessToken;
    let updatedSession = null;

    if (!accessToken || Date.now() >= (Number(session.expiresAt) || 0) - 60_000) {
      const refreshed = await refreshWhoopToken(fetchImpl, config, session);
      if (refreshed.needsReauth) {
        appendSetCookie(
          res,
          buildCookieString(WHOOP_SESSION_COOKIE, '', {
            maxAge: 0,
            httpOnly: true,
            sameSite: 'Lax',
            secure: secureCookie,
          })
        );
        return res.status(401).json({ success: false, needsReauth: true, error: refreshed.error });
      }
      accessToken = refreshed.accessToken;
      updatedSession = {
        ...session,
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        expiresAt: refreshed.expiresAt,
      };
    }

    const daysBack = Math.min(60, Math.max(1, parseInt(String(req.query?.days || '14'), 10) || 14));
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - (daysBack + 1) * 86_400_000);
    const startIso = startDate.toISOString();
    const endIso = endDate.toISOString();

    let cyclesRes = await fetchPaginatedWhoopCollection(fetchImpl, WHOOP_CYCLE_URL, accessToken, startIso, endIso);
    let workoutsRes = await fetchPaginatedWhoopCollection(fetchImpl, WHOOP_WORKOUT_URL, accessToken, startIso, endIso);

    if (cyclesRes.unauthorized || workoutsRes.unauthorized) {
      const refreshed = await refreshWhoopToken(fetchImpl, config, session);
      if (refreshed.needsReauth) {
        appendSetCookie(
          res,
          buildCookieString(WHOOP_SESSION_COOKIE, '', {
            maxAge: 0,
            httpOnly: true,
            sameSite: 'Lax',
            secure: secureCookie,
          })
        );
        return res.status(401).json({ success: false, needsReauth: true, error: refreshed.error });
      }
      accessToken = refreshed.accessToken;
      updatedSession = {
        ...session,
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        expiresAt: refreshed.expiresAt,
      };
      cyclesRes = await fetchPaginatedWhoopCollection(fetchImpl, WHOOP_CYCLE_URL, accessToken, startIso, endIso);
      workoutsRes = await fetchPaginatedWhoopCollection(fetchImpl, WHOOP_WORKOUT_URL, accessToken, startIso, endIso);
    }

    if (updatedSession) {
      const encrypted = encryptCookiePayload(updatedSession, config.cookieSecret, WHOOP_COOKIE_SALT);
      appendSetCookie(
        res,
        buildCookieString(WHOOP_SESSION_COOKIE, encrypted, {
          maxAge: 60 * 60 * 24 * 365,
          httpOnly: true,
          sameSite: 'Lax',
          secure: secureCookie,
        })
      );
    }

    if (cyclesRes.error || workoutsRes.error) {
      return res.status(502).json({
        success: false,
        error: cyclesRes.error || workoutsRes.error,
      });
    }

    const days = aggregateWhoopRecords(cyclesRes.records || [], workoutsRes.records || []);

    return res.status(200).json({
      success: true,
      days,
      user: session.user || null,
      syncedAt: new Date().toISOString(),
    });
  };
}

export default createWhoopSyncHandler();
