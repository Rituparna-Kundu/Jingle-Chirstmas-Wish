import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, normalizeUsername, validateUsername } from './authRepository';
import {
  EXPIRY_DATE_ISO,
  MAX_DECORATIONS,
  MAX_SENDER_NAME_LENGTH,
  MAX_WISH_LENGTH,
  checkAndRecordSubmissionQuota,
  generateLinkCode,
  isGiftExpired,
  isValidLinkCode,
  sanitizePlainText,
} from './security';
import type { GiftTreeDraft, GiftTreeRecord, ProcessedPhoto } from '../types';

const LOCAL_STORAGE_PREFIX = 'ctg_gift_';
const PHOTO_BUCKET = 'gift-photos';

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

  const client = getSupabase();

  if (!client) {
    // Local browser mode (works without Supabase configured)
    callbacks?.onStatus?.('Wrapping your gift…');
    let localPhotoDataUrl: string | null = null;
    if (photo) {
      localPhotoDataUrl = await blobToDataUrl(photo.blob);
    }

    const record: GiftTreeRecord = {
      linkCode,
      treeStyle: draft.treeStyle,
      decorations,
      boxStyle: draft.boxStyle,
      senderName,
      recipientUsername,
      wish,
      photoPath: photo ? photo.randomFilename : null,
      photoUrl: localPhotoDataUrl,
      createdAt,
      expiresAt: EXPIRY_DATE_ISO,
    };

    try {
      localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${linkCode}`, JSON.stringify(record));
    } catch {
      throw new Error(
        'Your device storage is full for local preview. Try removing the photo or connecting Supabase.'
      );
    }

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

  const { error: insertError } = await client.from('gift_trees').insert({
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

  return {
    record: {
      linkCode,
      treeStyle: draft.treeStyle,
      decorations,
      boxStyle: draft.boxStyle,
      senderName,
      recipientUsername,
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
      const parsed = JSON.parse(raw) as GiftTreeRecord;
      if (isGiftExpired(parsed.expiresAt)) {
        localStorage.removeItem(`${LOCAL_STORAGE_PREFIX}${cleanCode}`);
        return null;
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
