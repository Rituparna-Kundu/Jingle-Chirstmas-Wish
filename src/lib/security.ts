export const EXPIRY_DATE_ISO = '2026-12-31T23:59:59Z';
export const EXPIRY_DISPLAY_TEXT = '31 December 2026';

export const MAX_SENDER_NAME_LENGTH = 40;
export const MAX_WISH_LENGTH = 500;
export const MAX_DECORATIONS = 60;

const RATE_LIMIT_KEY = 'ctg_recent_submissions_v1';
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_SUBMISSIONS_PER_WINDOW = 6;
const CREATOR_KEY_STORAGE = 'ctg_creator_key_v1';

/**
 * Generates a high-entropy URL-safe random link code (~128 bits).
 */
export function generateLinkCode(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Generates a 256-bit private creator key (never put in shared URLs).
 */
export function generateCreatorKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isValidCreatorKey(key: string | null | undefined): boolean {
  if (!key) return false;
  const trimmed = key.trim();
  return trimmed.length >= 24 && trimmed.length <= 128 && /^[A-Za-z0-9_-]+$/.test(trimmed);
}

/**
 * Returns this browser's persistent private creator key, generating one on first use.
 */
export function getOrCreateCreatorKey(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const existing = localStorage.getItem(CREATOR_KEY_STORAGE);
    if (isValidCreatorKey(existing)) return existing!.trim();
    const created = generateCreatorKey();
    localStorage.setItem(CREATOR_KEY_STORAGE, created);
    return created;
  } catch {
    return null;
  }
}

export function readExistingCreatorKey(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const existing = localStorage.getItem(CREATOR_KEY_STORAGE);
    return isValidCreatorKey(existing) ? existing!.trim() : null;
  } catch {
    return null;
  }
}

/**
 * SHA-256 hex digest helper for local-mode notification ownership matching.
 */
export async function hashCreatorKeyHex(creatorKey: string): Promise<string> {
  const data = new TextEncoder().encode(creatorKey.trim());
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Validates that a link code matches expected URL-safe format and length.
 */
export function isValidLinkCode(code: string): boolean {
  return /^[A-Za-z0-9_-]{16,64}$/.test(code.trim());
}

/**
 * Sanitizes plain-text fields (strips control characters except newlines in wishes).
 */
export function sanitizePlainText(input: string, allowNewlines: boolean, maxLen: number): string {
  const cleaned = allowNewlines
    ? input.replace(/[^\S\r\n]+/g, ' ').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    : input.replace(/\s+/g, ' ').replace(/[\x00-\x1F\x7F]/g, '');
  return cleaned.trim().slice(0, maxLen);
}

/**
 * Checks whether a gift record has passed its retention cutoff.
 */
export function isGiftExpired(expiresAtIso: string, now: Date = new Date()): boolean {
  const expiry = new Date(expiresAtIso || EXPIRY_DATE_ISO);
  if (Number.isNaN(expiry.getTime())) {
    return now.getTime() > new Date(EXPIRY_DATE_ISO).getTime();
  }
  return now.getTime() > expiry.getTime();
}

/**
 * Client-side rate limiter to curb accidental or repeated submissions.
 */
export function checkAndRecordSubmissionQuota(nowMs: number = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  try {
    const raw = localStorage.getItem(RATE_LIMIT_KEY);
    const parsed: number[] = raw ? JSON.parse(raw) : [];
    const recent = parsed.filter((ts) => typeof ts === 'number' && nowMs - ts < RATE_LIMIT_WINDOW_MS);

    if (recent.length >= MAX_SUBMISSIONS_PER_WINDOW) {
      const oldest = Math.min(...recent);
      const retryAfterSeconds = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (nowMs - oldest)) / 1000));
      return { allowed: false, retryAfterSeconds };
    }

    recent.push(nowMs);
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(recent));
    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    // If localStorage is unavailable, fail open on client (server rules still apply).
    return { allowed: true, retryAfterSeconds: 0 };
  }
}
