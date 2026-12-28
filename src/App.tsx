import { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AddPhotoScreen } from './components/AddPhotoScreen';
import { AdminScreen } from './components/AdminScreen';
import {
  CreatorNotificationToast,
  type CreatorToastItem,
} from './components/CreatorNotificationToast';
import { DecorateScreen } from './components/DecorateScreen';
import { FloatingMusicButton } from './components/FloatingMusicButton';
import { FriendScreen } from './components/FriendScreen';
import { InboxScreen } from './components/InboxScreen';
import { NotificationBell } from './components/NotificationBell';
import { PreviewShareScreen } from './components/PreviewShareScreen';
import { SantaSleighOverlay } from './components/SantaSleighOverlay';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { WindChimesOverlay } from './components/WindChimesOverlay';
import { WriteWishScreen } from './components/WriteWishScreen';
import { normalizeUsername } from './lib/authRepository';
import {
  isChristmasMusicPlaying,
  startChristmasMusic,
  stopChristmasMusic,
  subscribeMusicState,
} from './lib/christmasMusic';
import {
  fetchCreatorNotifications,
  markCreatorNotificationsRead,
} from './lib/giftRepository';
import { MAX_DECORATIONS } from './lib/security';
import { addDecorationToList, createVintageStarterDecorations } from './lib/treeGeometry';
import {
  WISH_SAVED_EVENT,
  formatCreatorNotificationCopy,
  sendCreatorBrowserNotification,
} from './lib/wishNotifications';
import type {
  ActiveInboxAuth,
  CreatorNotification,
  DecorationItem,
  DecorationVariant,
  GiftBoxStyleId,
  GiftTreeRecord,
  ProcessedPhoto,
  TreeStyleId,
} from './types';

type CreatorStep = 'decorate' | 'wish' | 'photo' | 'share' | 'inbox' | 'admin';

const INBOX_SESSION_KEY = 'ctg_inbox_session_v1';
const NOTIFICATION_POLL_MS = 12000;

function loadSavedInboxSession(): ActiveInboxAuth | null {
  try {
    const raw = localStorage.getItem(INBOX_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveInboxAuth>;
    if (typeof parsed.username === 'string' && typeof parsed.password === 'string') {
      return { username: parsed.username, password: parsed.password };
    }
    return null;
  } catch {
    return null;
  }
}

function extractRouteFromLocation(): {
  friendLinkCode: string | null;
  recipientFromUrl: string | null;
  openInbox: boolean;
  openAdmin: boolean;
} {
  const path = window.location.pathname;
  const giftMatch = path.match(/^\/g\/([^/]+)\/?$/);
  if (giftMatch?.[1]) {
    return {
      friendLinkCode: decodeURIComponent(giftMatch[1]),
      recipientFromUrl: null,
      openInbox: false,
      openAdmin: false,
    };
  }
  const userMatch = path.match(/^\/u\/([^/]+)\/?$/);
  if (userMatch?.[1]) {
    return {
      friendLinkCode: null,
      recipientFromUrl: normalizeUsername(decodeURIComponent(userMatch[1])),
      openInbox: false,
      openAdmin: false,
    };
  }
  if (/^\/inbox\/?$/.test(path)) {
    return { friendLinkCode: null, recipientFromUrl: null, openInbox: true, openAdmin: false };
  }
  if (/^\/admin\/?$/.test(path)) {
    return { friendLinkCode: null, recipientFromUrl: null, openInbox: false, openAdmin: true };
  }

  const params = new URLSearchParams(window.location.search);
  const queryGift = params.get('gift');
  if (queryGift) {
    return {
      friendLinkCode: queryGift.trim(),
      recipientFromUrl: null,
      openInbox: false,
      openAdmin: false,
    };
  }
  const queryTo = params.get('to');
  if (queryTo) {
    return {
      friendLinkCode: null,
      recipientFromUrl: normalizeUsername(queryTo),
      openInbox: false,
      openAdmin: false,
    };
  }
  if (params.get('admin') === '1') {
    return { friendLinkCode: null, recipientFromUrl: null, openInbox: false, openAdmin: true };
  }
  return { friendLinkCode: null, recipientFromUrl: null, openInbox: false, openAdmin: false };
}

export function App() {
  const [initialRoute] = useState(() => extractRouteFromLocation());
  const [friendLinkCode, setFriendLinkCode] = useState<string | null>(initialRoute.friendLinkCode);
  const [openedFromInbox, setOpenedFromInbox] = useState(false);

  const [step, setStep] = useState<CreatorStep>(
    initialRoute.openAdmin ? 'admin' : initialRoute.openInbox ? 'inbox' : 'decorate'
  );
  const [inboxAuth, setInboxAuth] = useState<ActiveInboxAuth | null>(() => loadSavedInboxSession());

  // Tracks if the user is replying to a friend's gift (kept strictly in memory, never in URLs)
  const [replyToLinkCode, setReplyToLinkCode] = useState<string | null>(null);

  // Single global music player state — plays ONCE when the gift box is opened, never restarts across screens
  const [musicPlaying, setMusicPlaying] = useState<boolean>(() => isChristmasMusicPlaying());
  const cleanupTapFallbackRef = useRef<(() => void) | null>(null);

  const clearMusicTapFallback = useCallback(() => {
    cleanupTapFallbackRef.current?.();
    cleanupTapFallbackRef.current = null;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeMusicState((playing) => {
      setMusicPlaying(playing);
    });
    return () => {
      clearMusicTapFallback();
      unsubscribe();
    };
  }, [clearMusicTapFallback]);

  const handleGiftOpenedMusic = useCallback(() => {
    // Only start playing when the gift box is opened; never restart if already playing.
    if (isChristmasMusicPlaying()) return;
    void startChristmasMusic().then((started) => {
      if (started) {
        clearMusicTapFallback();
        return;
      }
      if (cleanupTapFallbackRef.current) return;
      const onNextGesture = () => {
        clearMusicTapFallback();
        if (!isChristmasMusicPlaying()) {
          void startChristmasMusic();
        }
      };
      window.addEventListener('pointerup', onNextGesture, { passive: true });
      window.addEventListener('keydown', onNextGesture, { passive: true });
      cleanupTapFallbackRef.current = () => {
        window.removeEventListener('pointerup', onNextGesture);
        window.removeEventListener('keydown', onNextGesture);
      };
    });
  }, [clearMusicTapFallback]);

  const handleToggleMusic = useCallback(() => {
    clearMusicTapFallback();
    if (isChristmasMusicPlaying()) {
      stopChristmasMusic();
    } else {
      void startChristmasMusic();
    }
  }, [clearMusicTapFallback]);

  // Private creator notifications (first gift opens & reply trees)
  const [creatorNotifications, setCreatorNotifications] = useState<CreatorNotification[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [creatorToasts, setCreatorToasts] = useState<CreatorToastItem[]>([]);
  const seenNotifIdsRef = useRef<Set<number> | null>(null);

  const dismissToast = useCallback((id: string) => {
    setCreatorToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((notification: CreatorNotification) => {
    const toastId = `notif-${notification.id}`;
    setCreatorToasts((prev) => {
      if (prev.some((t) => t.id === toastId)) return prev;
      return [{ id: toastId, notification }, ...prev].slice(0, 3);
    });
    window.setTimeout(() => {
      setCreatorToasts((prev) => prev.filter((item) => item.id !== toastId));
    }, 6500);
  }, []);

  const handleOpenGiftLink = useCallback((linkCode: string) => {
    setOpenedFromInbox(false);
    setFriendLinkCode(linkCode);
    const url = new URL(window.location.href);
    url.pathname = `/g/${encodeURIComponent(linkCode)}`;
    url.search = '';
    url.hash = '';
    window.history.pushState({}, '', url.toString());
  }, []);

  const syncCreatorNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const list = await fetchCreatorNotifications();
      setNotifError(null);
      setCreatorNotifications(list);

      const previousIds = seenNotifIdsRef.current;
      if (previousIds === null) {
        // First check this visit: show up to 2 missed unread notifications as friendly pop-ups
        const missedUnread = list.filter((item) => !item.readAt).slice(0, 2);
        for (const item of missedUnread) {
          pushToast(item);
        }
        seenNotifIdsRef.current = new Set(list.map((item) => item.id));
      } else {
        for (const item of list) {
          if (!previousIds.has(item.id)) {
            previousIds.add(item.id);
            if (!item.readAt) {
              pushToast(item);
              const copy = formatCreatorNotificationCopy(item.eventType, item.actorName);
              sendCreatorBrowserNotification(
                copy.title,
                copy.subtitle,
                `ctg-creator-${item.id}`,
                item.eventType === 'tree_reply' && item.replyLinkCode
                  ? () => handleOpenGiftLink(item.replyLinkCode!)
                  : undefined
              );
            }
          }
        }
      }
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Could not check notifications.');
    } finally {
      setNotifLoading(false);
    }
  }, [handleOpenGiftLink, pushToast]);

  useEffect(() => {
    void syncCreatorNotifications();

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        void syncCreatorNotifications();
      }
    }, NOTIFICATION_POLL_MS);

    const onFocusOrVisible = () => {
      if (!document.hidden) {
        void syncCreatorNotifications();
      }
    };
    const onWishSaved = () => {
      void syncCreatorNotifications();
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener(WISH_SAVED_EVENT, onWishSaved);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener(WISH_SAVED_EVENT, onWishSaved);
    };
  }, [syncCreatorNotifications]);

  const handleMarkAllNotificationsRead = useCallback(async () => {
    const now = new Date().toISOString();
    setCreatorNotifications((prev) =>
      prev.map((item) => (item.readAt ? item : { ...item, readAt: now }))
    );
    await markCreatorNotificationsRead();
  }, []);

  const unreadCreatorCount = creatorNotifications.filter((n) => !n.readAt).length;

  const handleInboxAuthChange = useCallback((next: ActiveInboxAuth | null) => {
    setInboxAuth(next);
    try {
      if (next) {
        localStorage.setItem(INBOX_SESSION_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(INBOX_SESSION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const [treeStyle, setTreeStyle] = useState<TreeStyleId>('classic-pine');
  const [decorations, setDecorations] = useState<DecorationItem[]>([]);
  const [undoStack, setUndoStack] = useState<DecorationItem[][]>([]);
  const [activeDecoration, setActiveDecoration] = useState<DecorationVariant>('velvet-bow');

  const [boxStyle, setBoxStyle] = useState<GiftBoxStyleId>('kraft-berry');
  const [senderName, setSenderName] = useState('');
  const [recipientUsername, setRecipientUsername] = useState(initialRoute.recipientFromUrl || '');
  const [wish, setWish] = useState('');
  const [photo, setPhoto] = useState<ProcessedPhoto | null>(null);

  useEffect(() => {
    const onPopState = () => {
      const route = extractRouteFromLocation();
      setFriendLinkCode(route.friendLinkCode);
      setOpenedFromInbox(false);
      if (route.recipientFromUrl) {
        setRecipientUsername(route.recipientFromUrl);
      }
      if (route.openAdmin) {
        setStep('admin');
      } else if (route.openInbox) {
        setStep('inbox');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const pushDecorations = useCallback((next: DecorationItem[]) => {
    setDecorations((prev) => {
      setUndoStack((stack) => [...stack.slice(-29), prev]);
      return next;
    });
  }, []);

  const handleAddDecoration = useCallback(
    (item: DecorationItem) => {
      if (decorations.length >= MAX_DECORATIONS) return;
      const next = addDecorationToList(decorations, item);
      pushDecorations(next);
    },
    [decorations, pushDecorations]
  );

  const handleRemoveDecoration = useCallback(
    (id: string) => {
      const next = decorations.filter((item) => item.id !== id);
      if (next.length !== decorations.length) {
        pushDecorations(next);
      }
    },
    [decorations, pushDecorations]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setDecorations(previous);
      return stack.slice(0, -1);
    });
  }, []);

  const handleClearDecorations = useCallback(() => {
    if (decorations.length === 0) return;
    pushDecorations([]);
  }, [decorations.length, pushDecorations]);

  const handleApplyPreset = useCallback(() => {
    pushDecorations(createVintageStarterDecorations());
  }, [pushDecorations]);

  const handleOpenInbox = useCallback(() => {
    setFriendLinkCode(null);
    setOpenedFromInbox(false);
    setStep('inbox');
  }, []);

  const handleOpenInboxGift = useCallback((gift: GiftTreeRecord) => {
    setOpenedFromInbox(true);
    setFriendLinkCode(gift.linkCode);
  }, []);

  const handleBackToInbox = useCallback(() => {
    setFriendLinkCode(null);
    setOpenedFromInbox(false);
    setStep('inbox');
  }, []);

  const resetForNewTree = useCallback(
    (parentCode?: string) => {
      if (photo?.previewUrl) {
        URL.revokeObjectURL(photo.previewUrl);
      }
      setTreeStyle('classic-pine');
      setDecorations([]);
      setUndoStack([]);
      setActiveDecoration('velvet-bow');
      setBoxStyle('kraft-berry');
      setSenderName('');
      setRecipientUsername('');
      setWish('');
      setPhoto(null);
      setOpenedFromInbox(false);
      setReplyToLinkCode(parentCode || null);
      setStep('decorate');

      if (window.location.pathname !== '/' || window.location.search) {
        window.history.pushState({}, '', '/');
      }
      setFriendLinkCode(null);
    },
    [photo]
  );

  // Snowfall, Santa sleigh, and hanging wind chimes appear across all screens.
  // All effects stay behind content (z-index: 1, pointer-events: none), pause when hidden,
  // and respect reduced motion.
  const screenKey = friendLinkCode ? `friend:${friendLinkCode}` : step;

  return (
    <>
      <SnowfallOverlay enabled />
      <SantaSleighOverlay enabled screenKey={screenKey} />
      <WindChimesOverlay enabled />

      <CreatorNotificationToast
        toasts={creatorToasts}
        onOpenGiftLink={handleOpenGiftLink}
        onDismiss={dismissToast}
      />

      <main className="app-shell">
        <div className="app-utility-bar">
          <button
            type="button"
            className="brand-chip"
            onClick={() => resetForNewTree()}
            aria-label="Christmas Tree Gift home"
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>Christmas Tree Gift</span>
          </button>

          <NotificationBell
            notifications={creatorNotifications}
            unreadCount={unreadCreatorCount}
            loading={notifLoading}
            error={notifError}
            onRefresh={() => void syncCreatorNotifications()}
            onMarkAllRead={() => void handleMarkAllNotificationsRead()}
            onOpenGiftLink={handleOpenGiftLink}
          />
        </div>

        {friendLinkCode ? (
          <FriendScreen
            linkCode={friendLinkCode}
            musicPlaying={musicPlaying}
            onToggleMusic={handleToggleMusic}
            onGiftOpened={handleGiftOpenedMusic}
            onMakeOwnTree={(parentCode) => resetForNewTree(parentCode)}
            onBackToInbox={openedFromInbox ? handleBackToInbox : undefined}
          />
        ) : step === 'admin' ? (
          <AdminScreen onBackHome={() => resetForNewTree()} />
        ) : step === 'inbox' ? (
          <InboxScreen
            auth={inboxAuth}
            onAuthChange={handleInboxAuthChange}
            onOpenGift={handleOpenInboxGift}
            onBackToDecorate={() => setStep('decorate')}
          />
        ) : step === 'decorate' ? (
          <DecorateScreen
            treeStyle={treeStyle}
            decorations={decorations}
            boxStyle={boxStyle}
            activeDecoration={activeDecoration}
            canUndo={undoStack.length > 0}
            onChangeTreeStyle={setTreeStyle}
            onSelectDecoration={setActiveDecoration}
            onAddDecoration={handleAddDecoration}
            onRemoveDecoration={handleRemoveDecoration}
            onUndo={handleUndo}
            onClear={handleClearDecorations}
            onApplyPreset={handleApplyPreset}
            onOpenInbox={handleOpenInbox}
            recipientUsername={recipientUsername || null}
            inboxUsername={inboxAuth?.username ?? null}
            onNext={() => setStep('wish')}
          />
        ) : step === 'wish' ? (
          <WriteWishScreen
            boxStyle={boxStyle}
            senderName={senderName}
            recipientUsername={recipientUsername}
            wish={wish}
            onChangeBoxStyle={setBoxStyle}
            onChangeSenderName={setSenderName}
            onChangeRecipientUsername={setRecipientUsername}
            onChangeWish={setWish}
            onBack={() => setStep('decorate')}
            onNext={() => setStep('photo')}
          />
        ) : step === 'photo' ? (
          <AddPhotoScreen
            photo={photo}
            onChangePhoto={setPhoto}
            onBack={() => setStep('wish')}
            onNext={() => setStep('share')}
          />
        ) : (
          <PreviewShareScreen
            draft={{
              treeStyle,
              decorations,
              boxStyle,
              senderName,
              recipientUsername: recipientUsername.trim() || null,
              parentLinkCode: replyToLinkCode,
              wish,
            }}
            photo={photo}
            musicPlaying={musicPlaying}
            onToggleMusic={handleToggleMusic}
            onGiftOpened={handleGiftOpenedMusic}
            onBack={() => setStep('photo')}
            onMakeAnother={() => resetForNewTree()}
          />
        )}
      </main>

      <FloatingMusicButton playing={musicPlaying} onToggle={handleToggleMusic} />
    </>
  );
}

export default App;
