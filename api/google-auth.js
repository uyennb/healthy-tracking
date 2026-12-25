// Vercel Serverless Function for NutriFit Google Drive OAuth2 (Authorization Code Flow)
// Keeps client_secret & refresh_token strictly on the server via encrypted HttpOnly cookies.
// Zero database required on Vercel.

import crypto from 'node:crypto';

const SESSION_COOKIE_NAME = 'nutrifit_gdrive_session';
const STATE_COOKIE_NAME = 'nutrifit_oauth_state';
const GDRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
].join(' ');

function sanitizeEnvValue(val) {
  if (!val) return '';
  return String(val).trim().replace(/^["'`]|["'`]$/g, '').trim();
}

export function getGoogleOAuthConfig(options = {}) {
  const clientId = sanitizeEnvValue(
    options.clientId ?? process.env.GOOGLE_CLIENT_ID ?? process.env.VITE_GOOGLE_CLIENT_ID
  );
  const clientSecret = sanitizeEnvValue(
    options.clientSecret ?? process.env.GOOGLE_CLIENT_SECRET
  );
  const cookieSecret = sanitizeEnvValue(
    options.cookieSecret ?? process.env.GOOGLE_AUTH_COOKIE_SECRET ?? clientSecret
  );

  return {
    clientId,
    clientSecret,
    cookieSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function deriveEncryptionKey(secret) {
  return crypto
    .createHash('sha256')
    .update(`${secret}::nutrifit_gdrive_session_v1`)
    .digest();
}

export function encryptSessionPayload(payload, secret) {
  if (!secret) throw new Error('Missing cookie encryption secret');
  const key = deriveEncryptionKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSessionPayload(tokenStr, secret) {
  if (!tokenStr || !secret || typeof tokenStr !== 'string') return null;
  try {
    const parts = tokenStr.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const authTag = Buffer.from(tagB64, 'base64url');
    const encrypted = Buffer.from(dataB64, 'base64url');
    const key = deriveEncryptionKey(secret);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8'));
  } catch {
    return null;
  }
}

function getRequestOrigin(req) {
  const protoHeader = req.headers?.['x-forwarded-proto'] || 'https';
  const proto = String(protoHeader).split(',')[0].trim() || 'https';
  const hostHeader = req.headers?.['x-forwarded-host'] || req.headers?.['host'] || 'localhost:5173';
  const host = String(hostHeader).split(',')[0].trim();
  // Local dev HTTP check
  const finalProto = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : proto;
  return `${finalProto}://${host}`;
}

function isHttpsRequest(req) {
  return getRequestOrigin(req).startsWith('https://');
}

function buildCookieString(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || '/'}`);
  if (typeof options.maxAge === 'number') parts.push(`Max-Age=${options.maxAge}`);
  if (options.httpOnly !== false) parts.push('HttpOnly');
  if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
  if (options.secure) parts.push('Secure');
  return parts.join('; ');
}

function appendSetCookie(res, cookieStr) {
  const existing = res.getHeader ? res.getHeader('Set-Cookie') : undefined;
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieStr]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieStr]);
  }
}

function redirectTo(res, location) {
  res.statusCode = 302;
  if (res.setHeader) {
    res.setHeader('Location', location);
  }
  res.end();
}

function renderPopupCallbackHtml(origin, payload) {
  const safePayloadJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const safeOriginJson = JSON.stringify(origin);
  const fallbackUrl = payload.success
    ? '/?gdrive_connected=1'
    : `/?gdrive_error=${encodeURIComponent(payload.error || 'auth_failed')}`;

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>NutriFit Google Drive Sync</title>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; background:#f8fafc; color:#0f172a;">
  <div style="text-align:center; padding:24px; max-width:360px;">
    <p style="font-weight:700; font-size:16px; margin-bottom:8px;">
      ${payload.success ? 'Đã kết nối Google Drive thành công!' : 'Không thể kết nối Google Drive'}
    </p>
    <p style="font-size:13px; color:#64748b; margin-bottom:16px;">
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
          window.opener.postMessage(Object.assign({ type: 'NUTRIFIT_GDRIVE_AUTH' }, data), targetOrigin);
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

export function createGoogleAuthHandler(deps = {}) {
  const fetchImpl = deps.fetchImpl || globalThis.fetch;

  return async function handler(req, res) {
    if (res.setHeader) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    }

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    const config = getGoogleOAuthConfig(deps.config);
    const action = String(req.query?.action || 'status').trim().toLowerCase();
    const cookies = parseCookies(req.headers?.cookie);
    const secureCookie = isHttpsRequest(req);
    const origin = getRequestOrigin(req);
    const redirectUri = `${origin}/api/google-auth?action=callback`;

    const existingSession = config.cookieSecret
      ? decryptSessionPayload(cookies[SESSION_COOKIE_NAME], config.cookieSecret)
      : null;

    // 1. Check OAuth configuration & current session status
    if (action === 'status') {
      return res.status(200).json({
        success: true,
        configured: config.configured,
        authenticated: Boolean(existingSession?.refreshToken),
        user: existingSession?.user || null,
        redirectUri,
      });
    }

    if (!config.configured) {
      return res.status(503).json({
        success: false,
        configured: false,
        error: 'Chưa cấu hình GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET trên Vercel.',
        redirectUri,
      });
    }

    // 2. Initiate Google OAuth login
    if (action === 'login') {
      const mode = req.query?.mode === 'popup' ? 'popup' : 'redirect';
      const nonce = crypto.randomBytes(16).toString('hex');
      const stateValue = `${nonce}:${mode}`;

      appendSetCookie(
        res,
        buildCookieString(STATE_COOKIE_NAME, stateValue, {
          maxAge: 600,
          httpOnly: true,
          sameSite: 'Lax',
          secure: secureCookie,
        })
      );

      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', config.clientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', GDRIVE_SCOPES);
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent');
      authUrl.searchParams.set('include_granted_scopes', 'true');
      authUrl.searchParams.set('state', stateValue);

      return redirectTo(res, authUrl.toString());
    }

    // 3. Handle Google OAuth callback
    if (action === 'callback') {
      const code = req.query?.code ? String(req.query.code) : '';
      const incomingState = req.query?.state ? String(req.query.state) : '';
      const oauthError = req.query?.error ? String(req.query.error) : '';
      const expectedState = cookies[STATE_COOKIE_NAME] || '';
      const mode = incomingState.endsWith(':popup') || expectedState.endsWith(':popup') ? 'popup' : 'redirect';

      // Clear state cookie
      appendSetCookie(
        res,
        buildCookieString(STATE_COOKIE_NAME, '', {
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
        return redirectTo(res, `/?gdrive_error=${encodeURIComponent(errorMessage)}`);
      };

      if (oauthError) {
        return sendCallbackFailure(oauthError === 'access_denied' ? 'Bạn đã hủy cấp quyền Google Drive' : oauthError);
      }

      if (!code || !incomingState || !expectedState || incomingState !== expectedState) {
        return sendCallbackFailure('Phiên xác thực Google không hợp lệ hoặc đã hết hạn');
      }

      try {
        const tokenRes = await fetchImpl('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: config.clientId,
            client_secret: config.clientSecret,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }).toString(),
        });

        const tokenJson = await tokenRes.json();
        if (!tokenRes.ok || !tokenJson.access_token) {
          return sendCallbackFailure(tokenJson.error_description || tokenJson.error || 'Không thể lấy token từ Google');
        }

        const refreshToken = tokenJson.refresh_token || existingSession?.refreshToken;
        if (!refreshToken) {
          return sendCallbackFailure('Google không cấp refresh_token. Hãy thử gỡ quyền ứng dụng trong tài khoản Google và đăng nhập lại.');
        }

        let user = existingSession?.user || { email: '' };
        try {
          const userRes = await fetchImpl('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokenJson.access_token}` },
          });
          if (userRes.ok) {
            const u = await userRes.json();
            user = {
              email: u.email || user.email || '',
              name: u.name || '',
              picture: u.picture || '',
            };
          }
        } catch {}

        const encryptedCookie = encryptSessionPayload(
          {
            refreshToken,
            user,
            createdAt: new Date().toISOString(),
          },
          config.cookieSecret
        );

        appendSetCookie(
          res,
          buildCookieString(SESSION_COOKIE_NAME, encryptedCookie, {
            maxAge: 60 * 60 * 24 * 365, // 1 year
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

        return redirectTo(res, '/?gdrive_connected=1');
      } catch (err) {
        return sendCallbackFailure(err?.message || 'Lỗi máy chủ khi kết nối Google');
      }
    }

    // 4. Refresh & return short-lived access_token for direct Google Drive API calls
    if (action === 'token') {
      if (!existingSession || !existingSession.refreshToken) {
        return res.status(401).json({
          success: false,
          authenticated: false,
          needsReauth: true,
          error: 'Chưa đăng nhập Google Drive',
        });
      }

      try {
        const refreshRes = await fetchImpl('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: config.clientId,
            client_secret: config.clientSecret,
            refresh_token: existingSession.refreshToken,
            grant_type: 'refresh_token',
          }).toString(),
        });

        const refreshJson = await refreshRes.json();

        if (!refreshRes.ok || !refreshJson.access_token) {
          const isRevoked = refreshJson.error === 'invalid_grant';
          if (isRevoked) {
            appendSetCookie(
              res,
              buildCookieString(SESSION_COOKIE_NAME, '', {
                maxAge: 0,
                httpOnly: true,
                sameSite: 'Lax',
                secure: secureCookie,
              })
            );
          }

          return res.status(401).json({
            success: false,
            authenticated: false,
            needsReauth: true,
            revoked: isRevoked,
            error: isRevoked
              ? 'Phiên Google Drive đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.'
              : (refreshJson.error_description || refreshJson.error || 'Không thể làm mới token Google'),
          });
        }

        return res.status(200).json({
          success: true,
          authenticated: true,
          accessToken: refreshJson.access_token,
          expiresIn: Number(refreshJson.expires_in) || 3600,
          user: existingSession.user || null,
        });
      } catch (err) {
        return res.status(502).json({
          success: false,
          authenticated: true,
          error: err?.message || 'Lỗi mạng khi làm mới token Google',
        });
      }
    }

    // 5. Logout & clear Google session cookie
    if (action === 'logout') {
      if (existingSession?.refreshToken) {
        try {
          await fetchImpl(
            `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(existingSession.refreshToken)}`,
            { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
          );
        } catch {}
      }

      appendSetCookie(
        res,
        buildCookieString(SESSION_COOKIE_NAME, '', {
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

export default createGoogleAuthHandler();
