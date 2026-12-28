import { describe, expect, it } from 'vitest';
import { computeResizedDimensions, validateImageFile } from '../imageProcessor';
import {
  EXPIRY_DATE_ISO,
  generateCreatorKey,
  generateLinkCode,
  getOrCreateCreatorKey,
  hashCreatorKeyHex,
  isGiftExpired,
  isValidCreatorKey,
  isValidLinkCode,
  sanitizePlainText,
} from '../security';
import {
  STAR_POSITION,
  addDecorationToList,
  clampToTreeBounds,
  createVintageStarterDecorations,
  pointerToNormalizedCoords,
} from '../treeGeometry';
import {
  buildFacebookShareUrl,
  buildWhatsAppShareUrl,
  formatShareMessage,
  formatShortDisplayUrl,
} from '../shareLinks';
import {
  fetchReceivedWishes,
  normalizeUsername,
  registerAccount,
  signInAccount,
  validateFourCharPassword,
  validateUsername,
} from '../authRepository';
import {
  NOTE_FREQUENCIES,
  WE_WISH_YOU_MELODY,
  computeMelodyDurationMs,
} from '../christmasMusic';
import {
  fetchCreatorNotifications,
  fetchGiftTree,
  markCreatorNotificationsRead,
  saveGiftTree,
} from '../giftRepository';
import { formatCreatorNotificationCopy } from '../wishNotifications';
import type { DecorationItem } from '../../types';

describe('treeGeometry', () => {
  it('snaps stars to the tree peak and replaces prior stars', () => {
    const pos = clampToTreeBounds(0.1, 0.9, 'star-gold');
    expect(pos).toEqual(STAR_POSITION);

    const first: DecorationItem = { id: '1', kind: 'star-gold', x: pos.x, y: pos.y };
    const bauble: DecorationItem = { id: '2', kind: 'bauble-red', x: 0.5, y: 0.5 };
    const secondStar: DecorationItem = { id: '3', kind: 'star-silver', x: pos.x, y: pos.y };

    const list1 = addDecorationToList([bauble], first);
    expect(list1).toHaveLength(2);

    const list2 = addDecorationToList(list1, secondStar);
    expect(list2).toHaveLength(2);
    expect(list2.some((d) => d.kind === 'star-gold')).toBe(false);
    expect(list2.some((d) => d.kind === 'star-silver')).toBe(true);
  });

  it('clamps ornaments within the conical tree bounds regardless of tap outside', () => {
    const topEdge = clampToTreeBounds(0.0, 0.16, 'bauble-red');
    expect(topEdge.x).toBeGreaterThan(0.4);
    expect(topEdge.x).toBeLessThan(0.5);

    const bottomEdge = clampToTreeBounds(1.0, 0.77, 'bauble-gold');
    expect(bottomEdge.x).toBeLessThanOrEqual(0.85);
    expect(bottomEdge.x).toBeGreaterThan(0.75);
  });

  it('maps pointer client coordinates to normalized 0..1 viewBox coordinates', () => {
    const coords = pointerToNormalizedCoords(180, 240, {
      left: 0,
      top: 0,
      width: 360,
      height: 480,
    });
    expect(coords).toEqual({ x: 0.5, y: 0.5 });
  });

  it('creates a vintage starter layout with a star topper, warm lights, and heirloom ornaments', () => {
    const starter = createVintageStarterDecorations();
    expect(starter.length).toBeGreaterThan(20);
    expect(starter.some((d) => d.kind === 'star-gold')).toBe(true);
    expect(starter.some((d) => d.kind === 'velvet-bow')).toBe(true);
    expect(starter.some((d) => d.kind === 'light-warm')).toBe(true);
    expect(starter.some((d) => d.kind === 'nutcracker')).toBe(true);
    expect(starter.some((d) => d.kind === 'rocking-horse')).toBe(true);
  });
});

describe('security helpers', () => {
  it('generates high-entropy URL-safe link codes', () => {
    const a = generateLinkCode();
    const b = generateLinkCode();
    expect(a).not.toBe(b);
    expect(isValidLinkCode(a)).toBe(true);
    expect(isValidLinkCode('short')).toBe(false);
    expect(isValidLinkCode('invalid/char*here123456')).toBe(false);
  });

  it('enforces the 31 December 2026 expiry cutoff', () => {
    expect(isGiftExpired(EXPIRY_DATE_ISO, new Date('2026-12-25T12:00:00Z'))).toBe(false);
    expect(isGiftExpired(EXPIRY_DATE_ISO, new Date('2027-01-01T00:00:00Z'))).toBe(true);
  });

  it('sanitizes plain text while preserving wish line breaks', () => {
    const wish = sanitizePlainText('  Merry Christmas!\nSee you soon  ', true, 500);
    expect(wish).toBe('Merry Christmas!\nSee you soon');

    const name = sanitizePlainText('  Alice   Bob \n ', false, 40);
    expect(name).toBe('Alice Bob');
  });
});

describe('imageProcessor helpers', () => {
  it('validates allowed image MIME types and size limits', () => {
    const badFile = new File(['hello'], 'note.txt', { type: 'text/plain' });
    expect(validateImageFile(badFile)).toContain('photo file');

    const goodFile = new File([new Uint8Array(128)], 'tree.jpg', { type: 'image/jpeg' });
    expect(validateImageFile(goodFile)).toBeNull();
  });

  it('computes aspect-preserving resized dimensions capped at 1200px', () => {
    expect(computeResizedDimensions(2400, 1200, 1200)).toEqual({ width: 1200, height: 600 });
    expect(computeResizedDimensions(800, 1600, 1200)).toEqual({ width: 600, height: 1200 });
    expect(computeResizedDimensions(640, 480, 1200)).toEqual({ width: 640, height: 480 });
  });
});

describe('shareLinks helpers', () => {
  it('builds WhatsApp and Facebook share URLs with the sender greeting and link', () => {
    const shareUrl = 'https://example.com/g/AbCdEfGhIjKlMnOpQrStUv';
    const waUrl = buildWhatsAppShareUrl('Maya', shareUrl, 'Warm wishes!');
    expect(waUrl).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(waUrl)).toContain('Maya');
    expect(decodeURIComponent(waUrl)).toContain('Warm wishes!');
    expect(decodeURIComponent(waUrl)).toContain(shareUrl);

    const fbUrl = buildFacebookShareUrl('Maya', shareUrl);
    expect(fbUrl).toContain('https://www.facebook.com/sharer/sharer.php?');
    expect(decodeURIComponent(fbUrl)).toContain(shareUrl);
  });

  it('formats share messages and short display URLs cleanly', () => {
    const msg = formatShareMessage('Sam', 'https://example.com/g/1234567890123456');
    expect(msg).toContain('Sam');
    expect(msg).toContain('https://example.com/g/1234567890123456');

    const short = formatShortDisplayUrl('https://my-tree.app/g/AbCdEfGhIjKlMnOpQrStUvWxYz');
    expect(short).toContain('my-tree.app/g/');
    expect(short.length).toBeLessThan(40);
  });
});

describe('christmasMusic melody', () => {
  it('defines a complete valid We Wish You a Merry Christmas melody in 3/4 time', () => {
    expect(WE_WISH_YOU_MELODY.length).toBeGreaterThan(40);
    for (const step of WE_WISH_YOU_MELODY) {
      expect(NOTE_FREQUENCIES[step.note]).toBeGreaterThan(100);
      expect(step.beats).toBeGreaterThan(0);
      if (step.chord) {
        for (const c of step.chord) {
          expect(NOTE_FREQUENCIES[c]).toBeGreaterThan(100);
        }
      }
    }
    const totalBeats = WE_WISH_YOU_MELODY.reduce((sum, s) => sum + s.beats, 0);
    expect(totalBeats).toBeGreaterThanOrEqual(45);
    expect(computeMelodyDurationMs()).toBeGreaterThan(15000);
    expect(computeMelodyDurationMs()).toBeLessThan(45000);
  });
});

describe('creator notifications and private creator key', () => {
  it('generates and validates 256-bit creator keys and hashes them consistently', async () => {
    const k1 = generateCreatorKey();
    const k2 = generateCreatorKey();
    expect(k1).not.toBe(k2);
    expect(isValidCreatorKey(k1)).toBe(true);
    expect(isValidCreatorKey('too-short')).toBe(false);
    expect(isValidCreatorKey('bad/key+chars=1234567890123456')).toBe(false);

    const h1 = await hashCreatorKeyHex(k1);
    const h1Again = await hashCreatorKeyHex(k1);
    const h2 = await hashCreatorKeyHex(k2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h1Again);
    expect(h1).not.toBe(h2);
  });

  it('tracks first open once, isolates notifications per creator key, and records reply trees', async () => {
    const store = new Map<string, string>();
    const prevStorage = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        get length() {
          return store.size;
        },
        key: (index: number) => Array.from(store.keys())[index] ?? null,
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          store.set(key, val);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
        clear: () => {
          store.clear();
        },
      },
    });

    try {
      // Creator A saves a gift
      const creatorAKey = getOrCreateCreatorKey()!;
      expect(isValidCreatorKey(creatorAKey)).toBe(true);

      const giftA = await saveGiftTree(
        {
          treeStyle: 'classic-pine',
          decorations: [],
          boxStyle: 'kraft-berry',
          senderName: 'Maya',
          wish: 'শুভ বড়দিন! Merry Christmas!',
        },
        null
      );

      // First open triggers one gift_opened notification
      await fetchGiftTree(giftA.record.linkCode);
      // Second open must NOT duplicate it
      await fetchGiftTree(giftA.record.linkCode);

      const creatorANotifsAfterOpen = await fetchCreatorNotifications();
      expect(creatorANotifsAfterOpen).toHaveLength(1);
      expect(creatorANotifsAfterOpen[0].eventType).toBe('gift_opened');
      expect(creatorANotifsAfterOpen[0].readAt).toBeNull();

      // Switch to Creator B (different browser)
      store.delete('ctg_creator_key_v1');
      const creatorBKey = getOrCreateCreatorKey()!;
      expect(creatorBKey).not.toBe(creatorAKey);

      // Creator B MUST NOT see Creator A's notifications
      expect(await fetchCreatorNotifications()).toHaveLength(0);

      // Creator B makes and shares a tree back to Creator A
      await saveGiftTree(
        {
          treeStyle: 'snowy-spruce',
          decorations: [],
          boxStyle: 'crimson-gold',
          senderName: 'Ritu',
          wish: 'Back to you!',
          parentLinkCode: giftA.record.linkCode,
        },
        null
      );

      // Switch back to Creator A
      store.set('ctg_creator_key_v1', creatorAKey);
      const creatorANotifsAfterReply = await fetchCreatorNotifications();
      expect(creatorANotifsAfterReply).toHaveLength(2);
      expect(creatorANotifsAfterReply.some((n) => n.eventType === 'tree_reply' && n.actorName === 'Ritu')).toBe(true);

      // Mark read only affects Creator A's unread rows
      await markCreatorNotificationsRead();
      const afterRead = await fetchCreatorNotifications();
      expect(afterRead.every((n) => n.readAt !== null)).toBe(true);

      // Friendly copy helper
      expect(formatCreatorNotificationCopy('gift_opened', 'Maya').title).toContain('opened');
      expect(formatCreatorNotificationCopy('tree_reply', 'Ritu').title).toContain('Ritu');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });
});

describe('authRepository validators', () => {
  it('normalizes and validates usernames cleanly', () => {
    expect(normalizeUsername(' @Maya_25 ')).toBe('maya_25');
    expect(validateUsername('maya')).toBeNull();
    expect(validateUsername('a.b-c_1')).toBeNull();
    expect(validateUsername('ab')).toContain('3 to 24');
    expect(validateUsername('bad user!')).toContain('only letters');
  });

  it('requires exact 4-character passwords without spaces', () => {
    expect(validateFourCharPassword('2026')).toBeNull();
    expect(validateFourCharPassword('x#7A')).toBeNull();
    expect(validateFourCharPassword('123')).toContain('exactly 4');
    expect(validateFourCharPassword('12345')).toContain('exactly 4');
    expect(validateFourCharPassword('12 4')).toContain('spaces');
  });

  it('registers, signs in, reports clear local errors, and fetches wishes in local mode', async () => {
    const store = new Map<string, string>();
    const prevStorage = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        get length() {
          return store.size;
        },
        key: (index: number) => Array.from(store.keys())[index] ?? null,
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          store.set(key, val);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
        clear: () => {
          store.clear();
        },
      },
    });

    try {
      await expect(signInAccount('ritu.parna', '2026')).rejects.toThrow(/No account for @ritu\.parna/);

      const account = await registerAccount('@Ritu.Parna', '2026');
      expect(account.username).toBe('ritu.parna');

      await expect(signInAccount('ritu.parna', '9999')).rejects.toThrow(/Wrong 4-character password/);

      const signedIn = await signInAccount('ritu.parna', '2026');
      expect(signedIn.username).toBe('ritu.parna');

      store.set(
        'ctg_gift_AbCdEfGhIjKlMnOpQrStUv',
        JSON.stringify({
          linkCode: 'AbCdEfGhIjKlMnOpQrStUv',
          senderName: 'Maya',
          recipientUsername: 'Ritu.Parna',
          treeStyle: 'classic-pine',
          decorations: [],
          boxStyle: 'kraft-berry',
          wish: 'Merry Christmas!',
          photoPath: null,
          photoUrl: null,
          createdAt: '2026-12-23T06:00:00Z',
          expiresAt: EXPIRY_DATE_ISO,
        })
      );

      const wishes = await fetchReceivedWishes('ritu.parna', '2026');
      expect(wishes).toHaveLength(1);
      expect(wishes[0].senderName).toBe('Maya');
      expect(wishes[0].wish).toBe('Merry Christmas!');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });
});
