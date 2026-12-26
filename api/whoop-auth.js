// Vercel Serverless Function for WHOOP OAuth 2.0 (Authorization Code Flow)
// Stores WHOOP tokens strictly server-side in an AES-256-GCM encrypted HttpOnly cookie.

import crypto from 'node:crypto';
import {
  sanitizeEnvValue,
  parseCookies,
  encryptCookiePayload,
  decryptCookiePayload,
  getRequestOrigin,
  isHttpsRequest,
  buildCookieString,
  appendSetCookie,
  redirectTo,
} from './sessionCrypto.js';

export const WHOOP_SESSION_COOKIE = 'nutrifit_whoop_session';
export const WHOOP_COOKIE_SALT = 'nutrifit_whoop_session_v1';
const WHOOP_STATE_COOKIE = 'nutrifit_whoop_state';

const WHOOP_AUTH_URL = 'https://api.prod.whoop.com/oauth/oauth2/auth';
export const WHOOP_TOKEN_URL = 'https://api.prod.whoop.com/oauth/oauth2/token';
const WHOOP_PROFILE_URL = 'https://api.prod.whoop.com/developer/v2/user/profile/basic';
const WHOOP_SCOPES = 'read:cycles read:workout read:profile offline';

export function getWhoopOAuthConfig(options = {}) {
  const clientId = sanitizeEnvValue(options.clientId ?? process.env.WHOOP_CLIENT_ID);
  const clientSecret = sanitizeEnvValue(options.clientSecret ?? process.env.WHOOP_CLIENT_SECRET);
  const cookieSecret = sanitizeEnvValue(
    options.cookieSecret ?? process.env.WHOOP_COOKIE_SECRET ?? clientSecret
  );

  return {
    clientId,
    clientSecret,
    cookieSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

function renderPopupCallbackHtml(origin, payload) {
  const safePayloadJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const safeOriginJson = JSON.stringify(origin);
  const fallbackUrl = payload.success
    ? '/?whoop_connected=1'
    : `/?whoop_error=${encodeURIComponent(payload.error || 'whoop_auth_failed')}`;

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>NutriFit WHOOP Sync</title>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; background:#0f172a; color:#f8fafc;">
  <div style="text-align:center; padding:24px; max-width:360px;">
    <p style="font-weight:700; font-size:16px; margin-bottom:8px;">
      ${payload.success ? 'Đã kết nối WHOOP thành công!' : 'Không thể kết nối WHOOP'}
    </p>
    <p style="font-size:13px; color:#94a3b8; margin-bottom:16px;">
      Cửa sổ này sẽ tự đóng...
    </p>
    <a href="${fallbackUrl}" style="display:inline-block; padding:10px 18px; background:#10b981; color:#fff; text-decoration:none; border-radius:10px; font-weight:700; font-size:13px;">
      Quay lại NutriFit
    </a>
  </div>
  <script>
    (function () {
      var data = ${safePayloadJson};
      var targetOrigin = ${safeOriginJson};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(Object.assign({ type: 'NUTRIFIT_WHOOP_AUTH' }, data), targetOrigin);
          window.close();
          return;
        }
      } catch (e) {}
      window.location.replace(${JSON.stringify(fallbackUrl)});
    })();
  </script>
</body>
</html>`;
}

export function createWhoopAuthHandler(deps = {}) {
  const fetchImpl = deps.fetchImpl || globalThis.fetch;

  return async function handler(req, res) {
    if (res.setHeader) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    }

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    const config = getWhoopOAuthConfig(deps.config);
    const action = String(req.query?.action || 'status').trim().toLowerCase();
    const cookies = parseCookies(req.headers?.cookie);
    const secureCookie = isHttpsRequest(req);
    const origin = getRequestOrigin(req);
    const redirectUri = `${origin}/api/whoop-auth?action=callback`;

    const existingSession = config.cookieSecret
      ? decryptCookiePayload(cookies[WHOOP_SESSION_COOKIE], config.cookieSecret, WHOOP_COOKIE_SALT)
      : null;

    if (action === 'status') {
      return res.status(200).json({
        success: true,
        configured: config.configured,
        authenticated: Boolean(existingSession?.refreshToken || existingSession?.accessToken),
        user: existingSession?.user || null,
        redirectUri,
      });
    }

    if (!config.configured) {
      return res.status(503).json({
        success: false,
        configured: false,
        error: 'Chưa cấu hình WHOOP_CLIENT_ID và WHOOP_CLIENT_SECRET trên Vercel.',
        redirectUri,
      });
    }

    if (action === 'login') {
      const mode = req.query?.mode === 'popup' ? 'popup' : 'redirect';
      const nonce = crypto.randomBytes(16).toString('hex');
      const stateValue = `${nonce}:${mode}`;

      appendSetCookie(
        res,
        buildCookieString(WHOOP_STATE_COOKIE, stateValue, {
          maxAge: 600,
          httpOnly: true,
          sameSite: 'Lax',
          secure: secureCookie,
        })
      );

      const authUrl = new URL(WHOOP_AUTH_URL);
      authUrl.searchParams.set('client_id', config.clientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', WHOOP_SCOPES);
      authUrl.searchParams.set('state', stateValue);

      return redirectTo(res, authUrl.toString());
    }

    if (action === 'callback') {
      const code = req.query?.code ? String(req.query.code) : '';
      const incomingState = req.query?.state ? String(req.query.state) : '';
      const oauthError = req.query?.error ? String(req.query.error) : '';
      const expectedState = cookies[WHOOP_STATE_COOKIE] || '';
      const mode = incomingState.endsWith(':popup') || expectedState.endsWith(':popup') ? 'popup' : 'redirect';

      appendSetCookie(
        res,
        buildCookieString(WHOOP_STATE_COOKIE, '', {
          maxAge: 0,
          httpOnly: true,
          sameSite: 'Lax',
          secure: secureCookie,
        })
      );

      const sendCallbackFailure = (errorMessage) => {
        if (mode === 'popup') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(renderPopupCallbackHtml(origin, { success: false, error: errorMessage }));
          return;
        }
        return redirectTo(res, `/?whoop_error=${encodeURIComponent(errorMessage)}`);
      };

      if (oauthError) {
        return sendCallbackFailure(oauthError === 'access_denied' ? 'Bạn đã hủy kết nối WHOOP' : oauthError);
      }

      if (!code || !incomingState || !expectedState || incomingState !== expectedState) {
        return sendCallbackFailure('Phiên xác thực WHOOP không hợp lệ hoặc đã hết hạn.');
      }

      try {
        const tokenRes = await fetchImpl(WHOOP_TOKEN_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            client_id: config.clientId,
            client_secret: config.clientSecret,
            redirect_uri: redirectUri,
          }).toString(),
        });

        const tokenJson = await tokenRes.json().catch(() => null);
        if (!tokenRes.ok || !tokenJson?.access_token) {
          return sendCallbackFailure(
            tokenJson?.error_description || tokenJson?.error || 'Không thể lấy token từ WHOOP.'
          );
        }

        let user = existingSession?.user || null;
        try {
          const profRes = await fetchImpl(WHOOP_PROFILE_URL, {
            headers: { Authorization: `Bearer ${tokenJson.access_token}` },
          });
          if (profRes.ok) {
            const p = await profRes.json();
            user = {
              userId: p.user_id,
              email: p.email || '',
              name: [p.first_name, p.last_name].filter(Boolean).join(' ').trim() || p.email || 'WHOOP Member',
            };
          }
        } catch {}

        const expiresInMs = (Number(tokenJson.expires_in) || 3600) * 1000;
        const encryptedCookie = encryptCookiePayload(
          {
            accessToken: tokenJson.access_token,
            refreshToken: tokenJson.refresh_token || existingSession?.refreshToken || '',
            expiresAt: Date.now() + expiresInMs,
            user,
            createdAt: new Date().toISOString(),
          },
          config.cookieSecret,
          WHOOP_COOKIE_SALT
        );

        appendSetCookie(
          res,
          buildCookieString(WHOOP_SESSION_COOKIE, encryptedCookie, {
            maxAge: 60 * 60 * 24 * 365,
            httpOnly: true,
            sameSite: 'Lax',
            secure: secureCookie,
          })
        );

        if (mode === 'popup') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(renderPopupCallbackHtml(origin, { success: true, user }));
          return;
        }

        return redirectTo(res, '/?whoop_connected=1');
      } catch (err) {
        return sendCallbackFailure(err?.message || 'Lỗi máy chủ khi kết nối WHOOP.');
      }
    }

    if (action === 'logout') {
      appendSetCookie(
        res,
        buildCookieString(WHOOP_SESSION_COOKIE, '', {
          maxAge: 0,
          httpOnly: true,
          sameSite: 'Lax',
          secure: secureCookie,
        })
      );
      return res.status(200).json({ success: true, authenticated: false });
    }

    return res.status(400).json({ success: false, error: 'Unsupported action' });
  };
}

export default createWhoopAuthHandler();
