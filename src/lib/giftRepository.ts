import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, normalizeUsername, validateUsername } from './authRepository';
import { dispatchWishSavedEvent } from './wishNotifications';
import {
  EXPIRY_DATE_ISO,
  MAX_DECORATIONS,
  MAX_SENDER_NAME_LENGTH,
  MAX_WISH_LENGTH,
  checkAndRecordSubmissionQuota,
  generateLinkCode,
  getOrCreateCreatorKey,
  hashCreatorKeyHex,
  isGiftExpired,
  isValidLinkCode,
  readExistingCreatorKey,
  sanitizePlainText,
} from './security';
import type {
  CreatorNotification,
  GiftTreeDraft,
  GiftTreeRecord,
  ProcessedPhoto,
} from '../types';

const LOCAL_STORAGE_PREFIX = 'ctg_gift_';
const LOCAL_NOTIFS_KEY = 'ctg_creator_notifications_v1';
const PHOTO_BUCKET = 'gift-photos';

interface LocalStoredGift extends GiftTreeRecord {
  openedCount?: number;
  creatorKeyHash?: string | null;
}

interface LocalStoredNotification extends CreatorNotification {
  creatorKeyHash: string;
}

function readLocalNotifications(): LocalStoredNotification[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LOCAL_NOTIFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalStoredNotification[]) : [];
  } catch {
    return [];
  }
}

function writeLocalNotifications(list: LocalStoredNotification[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LOCAL_NOTIFS_KEY, JSON.stringify(list.slice(-100)));
  } catch {
    // Ignore storage errors
  }
}

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

let cachedClient: SupabaseClient | null = null;

export { isSupabaseConfigured };

function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not save photo locally.'));
    reader.readAsDataURL(blob);
  });
}

export interface SaveGiftCallbacks {
  onStatus?: (message: string) => void;
}

/**
 * Uploads the processed photo (if present) and persists the gift tree.
 * Returns the saved record with its unique linkCode.
 */
export async function saveGiftTree(
  draft: GiftTreeDraft,
  photo: ProcessedPhoto | null,
  existingUploadedPath: string | null = null,
  callbacks?: SaveGiftCallbacks
): Promise<{ record: GiftTreeRecord; uploadedPath: string | null }> {
  const senderName = sanitizePlainText(draft.senderName, false, MAX_SENDER_NAME_LENGTH);
  const wish = sanitizePlainText(draft.wish, true, MAX_WISH_LENGTH);

  if (!senderName) {
    throw new Error('Please add your name so your friend knows who sent the gift.');
  }
  if (!wish) {
    throw new Error('Please write a Christmas wish to tuck inside the gift box.');
  }

  let recipientUsername: string | null = null;
  if (draft.recipientUsername && draft.recipientUsername.trim()) {
    const recErr = validateUsername(draft.recipientUsername);
    if (recErr) {
      throw new Error(`Friend's username: ${recErr}`);
    }
    recipientUsername = normalizeUsername(draft.recipientUsername);
  }

  const quota = checkAndRecordSubmissionQuota();
  if (!quota.allowed) {
    const mins = Math.ceil(quota.retryAfterSeconds / 60);
    throw new Error(`Too many gifts created quickly. Please wait about ${mins} minute(s) and try again.`);
  }

  const linkCode = generateLinkCode();
  const createdAt = new Date().toISOString();
  const decorations = draft.decorations.slice(0, MAX_DECORATIONS);
  const creatorKey = getOrCreateCreatorKey();
  const parentLinkCode =
    draft.parentLinkCode && isValidLinkCode(draft.parentLinkCode)
      ? draft.parentLinkCode.trim()
      : null;

  const client = getSupabase();

  if (!client) {
    // Local browser mode (works without Supabase configured)
    callbacks?.onStatus?.('Wrapping your gift…');
    let localPhotoDataUrl: string | null = null;
    if (photo) {
      localPhotoDataUrl = await blobToDataUrl(photo.blob);
    }

    const creatorKeyHash = creatorKey ? await hashCreatorKeyHex(creatorKey) : null;

    const record: LocalStoredGift = {
      linkCode,
      treeStyle: draft.treeStyle,
      decorations,
      boxStyle: draft.boxStyle,
      senderName,
      recipientUsername,
      parentLinkCode,
      wish,
      photoPath: photo ? photo.randomFilename : null,
      photoUrl: localPhotoDataUrl,
      createdAt,
      expiresAt: EXPIRY_DATE_ISO,
      openedCount: 0,
      creatorKeyHash,
    };

    try {
      localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${linkCode}`, JSON.stringify(record));
    } catch {
      throw new Error(
        'Your device storage is full for local preview. Try removing the photo or connecting Supabase.'
      );
    }

    // Local notification for reply tree
    if (parentLinkCode) {
      try {
        const parentRaw = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${parentLinkCode}`);
        if (parentRaw) {
          const parent = JSON.parse(parentRaw) as LocalStoredGift;
          if (parent.creatorKeyHash && parent.creatorKeyHash !== creatorKeyHash) {
            const existing = readLocalNotifications();
            existing.unshift({
              id: Date.now() + Math.floor(Math.random() * 1000),
              creatorKeyHash: parent.creatorKeyHash,
              eventType: 'tree_reply',
              giftLinkCode: parentLinkCode,
              replyLinkCode: linkCode,
              actorName: senderName,
              createdAt,
              readAt: null,
            });
            writeLocalNotifications(existing);
          }
        }
      } catch {
        // Ignore local notification error
      }
    }

    dispatchWishSavedEvent(recipientUsername);
    return { record, uploadedPath: record.photoPath };
  }

  // Supabase mode
  let uploadedPath = existingUploadedPath;

  if (photo && !uploadedPath) {
    callbacks?.onStatus?.('Uploading photo…');
    const { error: uploadError } = await client.storage
      .from(PHOTO_BUCKET)
      .upload(photo.randomFilename, photo.blob, {
        contentType: 'image/jpeg',
        cacheControl: '31536000',
        upsert: false,
      });

    if (uploadError) {
      throw new Error('Photo upload failed. Your tree design is safe — tap Retry to try again.');
    }
    uploadedPath = photo.randomFilename;
  }

  callbacks?.onStatus?.('Saving your tree & creating link…');

  let insertError: { code?: string; message?: string } | null = null;

  // Prefer the atomic RPC (sets creator_key_hash and triggers tree_reply notification)
  const rpcResult = await client.rpc('create_gift_tree', {
    p_link_code: linkCode,
    p_sender_name: senderName,
    p_recipient_username: recipientUsername,
    p_tree_style: draft.treeStyle,
    p_decorations: decorations,
    p_box_style: draft.boxStyle,
    p_wish: wish,
    p_photo_path: uploadedPath,
    p_expires_at: EXPIRY_DATE_ISO,
    p_creator_key: creatorKey,
    p_parent_link_code: parentLinkCode,
  });

  if (rpcResult.error) {
    const rpcMsg = (rpcResult.error.message || '').toLowerCase();
    const rpcMissing =
      rpcResult.error.code === 'PGRST202' || rpcMsg.includes('could not find the function');

    if (rpcMissing) {
      // Backwards-compatible fallback before the new SQL migration is run
      const fallback = await client.from('gift_trees').insert({
        link_code: linkCode,
        sender_name: senderName,
        recipient_username: recipientUsername,
        tree_style: draft.treeStyle,
        decorations,
        box_style: draft.boxStyle,
        wish,
        photo_path: uploadedPath,
        expires_at: EXPIRY_DATE_ISO,
      });
      insertError = fallback.error;
    } else {
      insertError = rpcResult.error;
    }
  }

  if (insertError) {
    console.error('[giftRepository] gift_trees insert failed:', insertError);
    const msg = (insertError.message || '').toLowerCase();
    if (
      insertError.code === 'PGRST204' ||
      insertError.code === '42703' ||
      insertError.code === '42P01' ||
      msg.includes('recipient_username') ||
      msg.includes('does not exist')
    ) {
      throw new Error(
        'Database setup is incomplete. Re-run supabase/schema.sql in your Supabase SQL Editor and retry.'
      );
    }
    throw new Error('Could not save your gift right now. Your tree is still here — please retry.');
  }

  const photoUrl = uploadedPath
    ? client.storage.from(PHOTO_BUCKET).getPublicUrl(uploadedPath).data.publicUrl
    : null;

  dispatchWishSavedEvent(recipientUsername);

  return {
    record: {
      linkCode,
      treeStyle: draft.treeStyle,
      decorations,
      boxStyle: draft.boxStyle,
      senderName,
      recipientUsername,
      parentLinkCode,
      wish,
      photoPath: uploadedPath,
      photoUrl,
      createdAt,
      expiresAt: EXPIRY_DATE_ISO,
    },
    uploadedPath,
  };
}

/**
 * Loads a single gift tree by exact link code.
 */
export async function fetchGiftTree(linkCode: string): Promise<GiftTreeRecord | null> {
  const cleanCode = linkCode.trim();
  if (!isValidLinkCode(cleanCode)) {
    return null;
  }

  const client = getSupabase();

  if (!client) {
    try {
      const raw = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${cleanCode}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as LocalStoredGift;
      if (isGiftExpired(parsed.expiresAt)) {
        localStorage.removeItem(`${LOCAL_STORAGE_PREFIX}${cleanCode}`);
        return null;
      }

      // Track first open in local mode and emit a creator notification
      const prevCount = typeof parsed.openedCount === 'number' ? parsed.openedCount : 0;
      parsed.openedCount = prevCount + 1;
      localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${cleanCode}`, JSON.stringify(parsed));

      if (prevCount === 0 && parsed.creatorKeyHash) {
        const list = readLocalNotifications();
        const alreadyExists = list.some(
          (n) => n.eventType === 'gift_opened' && n.giftLinkCode === parsed.linkCode
        );
        if (!alreadyExists) {
          list.unshift({
            id: Date.now() + Math.floor(Math.random() * 1000),
            creatorKeyHash: parsed.creatorKeyHash,
            eventType: 'gift_opened',
            giftLinkCode: parsed.linkCode,
            replyLinkCode: null,
            actorName: parsed.senderName,
            createdAt: new Date().toISOString(),
            readAt: null,
          });
          writeLocalNotifications(list);
        }
      }

      return parsed;
    } catch {
      return null;
    }
  }

  const { data, error } = await client.rpc('get_gift_tree', {
    p_link_code: cleanCode,
  });

  if (error) {
    throw new Error('Could not open this gift right now. Please check your connection and try again.');
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;

  if (isGiftExpired(row.expires_at)) {
    return null;
  }

  const photoUrl = row.photo_path
    ? client.storage.from(PHOTO_BUCKET).getPublicUrl(row.photo_path).data.publicUrl
    : null;

  return {
    linkCode: row.link_code,
    senderName: row.sender_name,
    treeStyle: row.tree_style,
    decorations: Array.isArray(row.decorations) ? row.decorations : [],
    boxStyle: row.box_style,
    wish: row.wish,
    photoPath: row.photo_path ?? null,
    photoUrl,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

/**
 * Fetches private notifications (first gift opens & reply trees) belonging strictly
 * to this browser's private creator key.
 */
export async function fetchCreatorNotifications(): Promise<CreatorNotification[]> {
  const creatorKey = readExistingCreatorKey();
  if (!creatorKey) return [];

  const client = getSupabase();

  if (!client) {
    const hash = await hashCreatorKeyHex(creatorKey);
    return readLocalNotifications()
      .filter((n) => n.creatorKeyHash === hash)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, 50)
      .map(({ creatorKeyHash: _omit, ...rest }) => rest);
  }

  const { data, error } = await client.rpc('get_creator_notifications', {
    p_creator_key: creatorKey,
  });

  if (error) {
    const msg = (error.message || '').toLowerCase();
    // Gracefully return empty if the SQL migration hasn't been executed yet
    if (error.code === 'PGRST202' || msg.includes('could not find the function')) {
      return [];
    }
    throw new Error('Could not check notifications right now.');
  }

  const rows = Array.isArray(data) ? data : [];
  return rows.map((row) => ({
    id: Number(row.id),
    eventType: row.event_type === 'tree_reply' ? 'tree_reply' : 'gift_opened',
    giftLinkCode: String(row.gift_link_code),
    replyLinkCode: row.reply_link_code ? String(row.reply_link_code) : null,
    actorName: row.actor_name ? String(row.actor_name) : null,
    createdAt: String(row.created_at),
    readAt: row.read_at ? String(row.read_at) : null,
  }));
}

/**
 * Marks matching creator notifications as read (server checks creator key ownership).
 */
export async function markCreatorNotificationsRead(ids?: number[]): Promise<void> {
  const creatorKey = readExistingCreatorKey();
  if (!creatorKey) return;

  const client = getSupabase();

  if (!client) {
    const hash = await hashCreatorKeyHex(creatorKey);
    const idSet = ids ? new Set(ids) : null;
    const now = new Date().toISOString();
    const updated = readLocalNotifications().map((n) => {
      if (n.creatorKeyHash !== hash || n.readAt !== null) return n;
      if (idSet && !idSet.has(n.id)) return n;
      return { ...n, readAt: now };
    });
    writeLocalNotifications(updated);
    return;
  }

  const { error } = await client.rpc('mark_creator_notifications_read', {
    p_creator_key: creatorKey,
    p_ids: ids && ids.length > 0 ? ids : null,
  });

  if (error) {
    const msg = (error.message || '').toLowerCase();
    if (error.code === 'PGRST202' || msg.includes('could not find the function')) {
      return;
    }
    console.warn('[giftRepository] mark_creator_notifications_read failed:', error);
  }
}
