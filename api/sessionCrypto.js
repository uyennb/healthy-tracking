// Shared AES-256-GCM HttpOnly Cookie & HTTP utilities for Vercel Serverless Functions
import crypto from 'node:crypto';

export function sanitizeEnvValue(val) {
  if (!val) return '';
  return String(val).trim().replace(/^["'`]|["'`]$/g, '').trim();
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

function deriveEncryptionKey(secret, salt) {
  return crypto
    .createHash('sha256')
    .update(`${secret}::${salt}`)
    .digest();
}

export function encryptCookiePayload(payload, secret, salt = 'nutrifit_session_v1') {
  if (!secret) throw new Error('Missing cookie encryption secret');
  const key = deriveEncryptionKey(secret, salt);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptCookiePayload(tokenStr, secret, salt = 'nutrifit_session_v1') {
  if (!tokenStr || !secret || typeof tokenStr !== 'string') return null;
  try {
    const parts = tokenStr.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const authTag = Buffer.from(tagB64, 'base64url');
    const encrypted = Buffer.from(dataB64, 'base64url');
    const key = deriveEncryptionKey(secret, salt);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8'));
  } catch {
    return null;
  }
}

export function getRequestOrigin(req) {
  const protoHeader = req.headers?.['x-forwarded-proto'] || 'https';
  const proto = String(protoHeader).split(',')[0].trim() || 'https';
  const hostHeader = req.headers?.['x-forwarded-host'] || req.headers?.['host'] || 'localhost:5173';
  const host = String(hostHeader).split(',')[0].trim();
  const finalProto = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : proto;
  return `${finalProto}://${host}`;
}

export function isHttpsRequest(req) {
  return getRequestOrigin(req).startsWith('https://');
}

export function buildCookieString(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || '/'}`);
  if (typeof options.maxAge === 'number') parts.push(`Max-Age=${options.maxAge}`);
  if (options.httpOnly !== false) parts.push('HttpOnly');
  if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
  if (options.secure) parts.push('Secure');
  return parts.join('; ');
}

export function appendSetCookie(res, cookieStr) {
  const existing = res.getHeader ? res.getHeader('Set-Cookie') : undefined;
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieStr]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieStr]);
  }
}

export function redirectTo(res, location) {
  res.statusCode = 302;
  if (res.setHeader) {
    res.setHeader('Location', location);
  }
  res.end();
}
