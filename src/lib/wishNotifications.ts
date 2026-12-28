import { normalizeUsername } from './authRepository';
import type { GiftTreeRecord } from '../types';

const SEEN_WISHES_PREFIX = 'ctg_seen_wishes_v1_';
const UNREAD_WISHES_PREFIX = 'ctg_unread_wishes_v1_';
const NOTIF_PREF_KEY = 'ctg_wish_notif_enabled_v1';
const MAX_STORED_CODES = 500;

export const WISH_SAVED_EVENT = 'ctg:wish-saved';

function readCodeList(key: string): string[] | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return null;
  }
}

function writeCodeList(key: string, codes: Iterable<string>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const unique = Array.from(new Set(codes)).slice(-MAX_STORED_CODES);
    localStorage.setItem(key, JSON.stringify(unique));
  } catch {
    // Ignore storage errors
  }
}

export function loadSeenWishCodes(username: string): Set<string> | null {
  const clean = normalizeUsername(username);
  if (!clean) return null;
  const list = readCodeList(`${SEEN_WISHES_PREFIX}${clean}`);
  return list === null ? null : new Set(list);
}

export function saveSeenWishCodes(username: string, codes: Iterable<string>): void {
  const clean = normalizeUsername(username);
  if (!clean) return;
  writeCodeList(`${SEEN_WISHES_PREFIX}${clean}`, codes);
}

export function loadUnreadWishCodes(username: string): Set<string> {
  const clean = normalizeUsername(username);
  if (!clean) return new Set();
  const list = readCodeList(`${UNREAD_WISHES_PREFIX}${clean}`);
  return new Set(list ?? []);
}

export function saveUnreadWishCodes(username: string, codes: Iterable<string>): void {
  const clean = normalizeUsername(username);
  if (!clean) return;
  writeCodeList(`${UNREAD_WISHES_PREFIX}${clean}`, codes);
}

export interface NewWishDetectionResult {
  newWishes: GiftTreeRecord[];
  nextSeenCodes: Set<string>;
  isBaseline: boolean;
}

/**
 * Compares fetched wishes against previously seen linkCodes.
 * On first sync (seenCodes === null), records all existing wishes as baseline
 * without triggering notifications for old wishes.
 */
export function detectNewWishes(
  wishes: GiftTreeRecord[],
  seenCodes: Set<string> | null
): NewWishDetectionResult {
  if (seenCodes === null) {
    return {
      newWishes: [],
      nextSeenCodes: new Set(wishes.map((w) => w.linkCode)),
      isBaseline: true,
    };
  }

  const nextSeenCodes = new Set(seenCodes);
  const newWishes: GiftTreeRecord[] = [];

  for (const wish of wishes) {
    if (!nextSeenCodes.has(wish.linkCode)) {
      newWishes.push(wish);
      nextSeenCodes.add(wish.linkCode);
    }
  }

  return {
    newWishes,
    nextSeenCodes,
    isBaseline: false,
  };
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.Notification !== 'undefined';
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export function getNotificationPreference(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(NOTIF_PREF_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setNotificationPreference(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(NOTIF_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    const result = await window.Notification.requestPermission();
    if (result === 'granted') {
      setNotificationPreference(true);
    }
    return result;
  } catch {
    return getBrowserNotificationPermission();
  }
}

export function sendWishBrowserNotification(
  wish: GiftTreeRecord,
  onClick?: () => void
): Notification | null {
  if (!isBrowserNotificationSupported()) return null;
  if (window.Notification.permission !== 'granted') return null;
  if (!getNotificationPreference()) return null;

  const trimmed = wish.wish.replace(/\s+/g, ' ').trim();
  const snippet = trimmed.length > 120 ? `${trimmed.slice(0, 117)}…` : trimmed;

  try {
    const notification = new window.Notification(`🎄 New wish from ${wish.senderName}`, {
      body: snippet,
      tag: `wish-${wish.linkCode}`,
    });
    notification.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus errors
      }
      notification.close();
      onClick?.();
    };
    return notification;
  } catch {
    return null;
  }
}

export function sendCreatorBrowserNotification(
  title: string,
  body: string,
  tag: string,
  onClick?: () => void
): Notification | null {
  if (!isBrowserNotificationSupported()) return null;
  if (window.Notification.permission !== 'granted') return null;
  if (!getNotificationPreference()) return null;

  try {
    const notification = new window.Notification(title, {
      body,
      tag,
    });
    notification.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus errors
      }
      notification.close();
      onClick?.();
    };
    return notification;
  } catch {
    return null;
  }
}

export function formatCreatorNotificationCopy(
  eventType: 'gift_opened' | 'tree_reply',
  actorName: string | null
): { title: string; subtitle: string } {
  if (eventType === 'tree_reply') {
    const who = actorName?.trim() || 'A friend';
    return {
      title: `🎄 ${who} made a tree back for you!`,
      subtitle: 'Tap to open their Christmas gift and wish.',
    };
  }
  return {
    title: '🎁 Your gift has been opened!',
    subtitle: 'Your friend just unwrapped the Christmas tree you shared.',
  };
}

export function dispatchWishSavedEvent(recipientUsername: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(WISH_SAVED_EVENT, {
        detail: {
          recipientUsername: recipientUsername ? normalizeUsername(recipientUsername) : null,
        },
      })
    );
  } catch {
    // Ignore event dispatch errors
  }
}
