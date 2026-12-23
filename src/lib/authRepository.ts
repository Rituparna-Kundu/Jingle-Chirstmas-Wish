import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isGiftExpired } from './security';
import type { GiftTreeRecord, WishAccount } from '../types';

const ACCOUNTS_KEY = 'ctg_accounts_v1';
const LOCAL_GIFT_PREFIX = 'ctg_gift_';
const AUTH_ATTEMPTS_KEY = 'ctg_auth_attempts_v1';
const PHOTO_BUCKET = 'gift-photos';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 2 * 60 * 1000; // 2 minutes cooldown

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

function describeSupabaseRpcError(
  error: { code?: string; message?: string },
  fallback: string
): string {
  const msg = (error.message || '').toLowerCase();
  if (msg.includes('too many failed attempts')) {
    return 'Too many failed attempts. Please wait 5 minutes and try again.';
  }
  if (error.code === 'PGRST202' || msg.includes('could not find the function')) {
    return 'Database setup is incomplete (missing account functions). Run supabase/schema.sql in your Supabase SQL Editor.';
  }
  if (msg.includes('crypt') || msg.includes('gen_salt') || msg.includes('pgcrypto')) {
    return 'Database setup needs pgcrypto in the function search_path. Re-run the updated supabase/schema.sql in Supabase SQL Editor.';
  }
  if (msg.includes('relation') && msg.includes('does not exist')) {
    return 'Database tables are missing. Run supabase/schema.sql in your Supabase SQL Editor.';
  }
  return fallback;
}

function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

interface StoredLocalAccount {
  username: string;
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function validateUsername(raw: string): string | null {
  const username = normalizeUsername(raw);
  if (username.length < 3 || username.length > 24) {
    return 'Username must be 3 to 24 characters.';
  }
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return 'Use only letters, numbers, dots, underscores, or hyphens.';
  }
  return null;
}

export function validateFourCharPassword(password: string): string | null {
  if (password.length !== 4) {
    return 'Password must be exactly 4 characters.';
  }
  if (/\s/.test(password)) {
    return 'Password cannot contain spaces.';
  }
  if (/[\x00-\x1F\x7F]/.test(password)) {
    return 'Password contains invalid characters.';
  }
  return null;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Hashes a 4-character password with a per-user random salt using PBKDF2-SHA256
 * (100,000 iterations) so plaintext passwords are never stored in browser storage.
 */
async function hashPassword(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(saltHex) as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derived));
}

function loadLocalAccounts(): Record<string, StoredLocalAccount> {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StoredLocalAccount>) : {};
  } catch {
    return {};
  }
}

function saveLocalAccounts(accounts: Record<string, StoredLocalAccount>) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function checkLoginRateLimit(nowMs: number = Date.now()): {
  allowed: boolean;
  waitSeconds: number;
} {
  try {
    const raw = localStorage.getItem(AUTH_ATTEMPTS_KEY);
    const recent: number[] = (raw ? JSON.parse(raw) : []).filter(
      (ts: unknown) => typeof ts === 'number' && nowMs - ts < LOCKOUT_WINDOW_MS
    );
    if (recent.length >= MAX_FAILED_ATTEMPTS) {
      const oldest = Math.min(...recent);
      return {
        allowed: false,
        waitSeconds: Math.max(1, Math.ceil((LOCKOUT_WINDOW_MS - (nowMs - oldest)) / 1000)),
      };
    }
    return { allowed: true, waitSeconds: 0 };
  } catch {
    return { allowed: true, waitSeconds: 0 };
  }
}

function recordFailedLoginAttempt(nowMs: number = Date.now()) {
  try {
    const raw = localStorage.getItem(AUTH_ATTEMPTS_KEY);
    const recent: number[] = (raw ? JSON.parse(raw) : []).filter(
      (ts: unknown) => typeof ts === 'number' && nowMs - ts < LOCKOUT_WINDOW_MS
    );
    recent.push(nowMs);
    localStorage.setItem(AUTH_ATTEMPTS_KEY, JSON.stringify(recent));
  } catch {
    // Ignore storage errors
  }
}

function clearFailedLoginAttempts() {
  try {
    localStorage.removeItem(AUTH_ATTEMPTS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function registerAccount(
  rawUsername: string,
  password: string
): Promise<WishAccount> {
  const usernameErr = validateUsername(rawUsername);
  if (usernameErr) throw new Error(usernameErr);
  const pwErr = validateFourCharPassword(password);
  if (pwErr) throw new Error(pwErr);

  const username = normalizeUsername(rawUsername);
  const client = getSupabase();

  if (!client) {
    const accounts = loadLocalAccounts();
    if (accounts[username]) {
      throw new Error(`@${username} is already registered. Please sign in instead.`);
    }
    const saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
    const saltHex = bytesToHex(saltBytes);
    const hashHex = await hashPassword(password, saltHex);
    const createdAt = new Date().toISOString();

    accounts[username] = { username, saltHex, hashHex, createdAt };
    saveLocalAccounts(accounts);
    clearFailedLoginAttempts();
    return { username, createdAt };
  }

  const { data, error } = await client.rpc('register_wish_account', {
    p_username: username,
    p_password: password,
  });

  if (error) {
    console.error('[authRepository] register_wish_account failed:', error);
    if (error.message?.toLowerCase().includes('already taken')) {
      throw new Error(`@${username} is already registered. Please sign in instead.`);
    }
    throw new Error(
      describeSupabaseRpcError(error, 'Could not create your account right now. Please try again.')
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  clearFailedLoginAttempts();
  return {
    username: row?.username || username,
    createdAt: row?.created_at || new Date().toISOString(),
  };
}

export async function signInAccount(
  rawUsername: string,
  password: string
): Promise<WishAccount> {
  const limit = checkLoginRateLimit();
  if (!limit.allowed) {
    throw new Error(`Too many wrong attempts. Please wait ${limit.waitSeconds}s and try again.`);
  }

  const usernameErr = validateUsername(rawUsername);
  if (usernameErr) throw new Error(usernameErr);
  const pwErr = validateFourCharPassword(password);
  if (pwErr) throw new Error(pwErr);

  const username = normalizeUsername(rawUsername);
  const client = getSupabase();

  if (!client) {
    const accounts = loadLocalAccounts();
    const record = accounts[username];
    if (!record) {
      recordFailedLoginAttempt();
      throw new Error(
        `No account for @${username} found in this browser. Tap "Create Account" here, or connect Supabase so accounts sync across devices.`
      );
    }
    const candidateHash = await hashPassword(password, record.saltHex);
    if (candidateHash !== record.hashHex) {
      recordFailedLoginAttempt();
      throw new Error('Wrong 4-character password.');
    }
    clearFailedLoginAttempts();
    return { username: record.username, createdAt: record.createdAt };
  }

  const { data, error } = await client.rpc('verify_wish_account', {
    p_username: username,
    p_password: password,
  });

  if (error) {
    console.error('[authRepository] verify_wish_account failed:', error);
    const msg = (error.message || '').toLowerCase();
    if (msg.includes('account not found')) {
      recordFailedLoginAttempt();
      throw new Error(`No account found for @${username}. Tap "Create Account" to register it.`);
    }
    if (msg.includes('account is disabled')) {
      throw new Error(`The account @${username} is currently disabled.`);
    }
    throw new Error(
      describeSupabaseRpcError(
        error,
        'Could not sign in right now. Please check your connection and try again.'
      )
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    recordFailedLoginAttempt();
    throw new Error('Wrong 4-character password.');
  }

  clearFailedLoginAttempts();
  return {
    username: row.username,
    createdAt: row.created_at,
  };
}

export async function fetchReceivedWishes(
  rawUsername: string,
  password: string
): Promise<GiftTreeRecord[]> {
  const username = normalizeUsername(rawUsername);
  const client = getSupabase();

  if (!client) {
    // Re-verify password hash locally before reading any wishes (without affecting rate-limit state)
    const accounts = loadLocalAccounts();
    const record = accounts[username];
    if (!record) {
      throw new Error(`No account for @${username} found in this browser.`);
    }
    const candidateHash = await hashPassword(password, record.saltHex);
    if (candidateHash !== record.hashHex) {
      throw new Error('Wrong 4-character password.');
    }

    const results: GiftTreeRecord[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(LOCAL_GIFT_PREFIX)) continue;
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as GiftTreeRecord;
        if (isGiftExpired(parsed.expiresAt)) continue;
        if (normalizeUsername(parsed.recipientUsername || '') === username) {
          results.push(parsed);
        }
      } catch {
        // Skip malformed entries
      }
    }

    return results.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  const { data, error } = await client.rpc('get_received_wishes', {
    p_username: username,
    p_password: password,
  });

  if (error) {
    console.error('[authRepository] get_received_wishes failed:', error);
    throw new Error(
      describeSupabaseRpcError(error, 'Could not load your wishes right now. Please try again.')
    );
  }

  const rows = Array.isArray(data) ? data : [];
  return rows
    .filter((row) => !isGiftExpired(row.expires_at))
    .map((row) => ({
      linkCode: row.link_code,
      senderName: row.sender_name,
      recipientUsername: row.recipient_username ?? null,
      treeStyle: row.tree_style,
      decorations: Array.isArray(row.decorations) ? row.decorations : [],
      boxStyle: row.box_style,
      wish: row.wish,
      photoPath: row.photo_path ?? null,
      photoUrl: row.photo_path
        ? client.storage.from(PHOTO_BUCKET).getPublicUrl(row.photo_path).data.publicUrl
        : null,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    }));
}
