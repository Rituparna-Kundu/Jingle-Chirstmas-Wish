import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AdminScreen } from './components/AdminScreen';
import { DecorateScreen } from './components/DecorateScreen';
import { FriendScreen } from './components/FriendScreen';
import { GiftScreen } from './components/GiftScreen';
import { InboxScreen } from './components/InboxScreen';
import { MusicFab } from './components/MusicFab';
import { PreviewShareScreen } from './components/PreviewShareScreen';
import { normalizeUsername } from './lib/authRepository';
import { addDecorationToList, createVintageStarterDecorations } from './lib/treeGeometry';
import { MAX_DECORATIONS } from './lib/security';
import type {
  ActiveInboxAuth,
  DecorationItem,
  DecorationVariant,
  GiftBoxStyleId,
  GiftTreeRecord,
  ProcessedPhoto,
  TreeStyleId,
} from './types';

// Decorative effects are code-split and only loaded after the main content
const EffectsLayer = lazy(() => import('./components/effects/EffectsLayer'));

/** Resolves once the page has loaded and the browser is idle. */
function useAfterMainContent(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let idleId: number | undefined;
    let timer: number | undefined;
    const go = () => {
      const ric = (window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }).requestIdleCallback;
      if (ric) idleId = ric(() => setReady(true), { timeout: 1500 });
      else timer = window.setTimeout(() => setReady(true), 300);
    };
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
    return () => {
      window.removeEventListener('load', go);
      if (timer) window.clearTimeout(timer);
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void })
        .cancelIdleCallback;
      if (idleId !== undefined && cic) cic(idleId);
    };
  }, []);
  return ready;
}

type CreatorStep = 'decorate' | 'gift' | 'share' | 'inbox' | 'admin';

const INBOX_SESSION_KEY = 'ctg_inbox_session_v1';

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

  const resetForNewTree = useCallback(() => {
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
    setStep('decorate');

    if (window.location.pathname !== '/' || window.location.search) {
      window.history.pushState({}, '', '/');
    }
    setFriendLinkCode(null);
  }, [photo]);

  const effectsReady = useAfterMainContent();
  const screenKey = friendLinkCode ? `friend:${friendLinkCode}` : step;
  // Tree screens (decorating the tree) stay effect-free
  const showEffects = effectsReady && screenKey !== 'decorate';

  return (
    <>
    {showEffects && (
      <Suspense fallback={null}>
        <EffectsLayer screenKey={screenKey} />
      </Suspense>
    )}
    <main className="app-shell">
      {friendLinkCode ? (
        <FriendScreen
          linkCode={friendLinkCode}
          onMakeOwnTree={resetForNewTree}
          onBackToInbox={openedFromInbox ? handleBackToInbox : undefined}
        />
      ) : step === 'admin' ? (
        <AdminScreen onBackHome={resetForNewTree} />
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
          onNext={() => setStep('gift')}
        />
      ) : step === 'gift' ? (
        <GiftScreen
          boxStyle={boxStyle}
          senderName={senderName}
          recipientUsername={recipientUsername}
          wish={wish}
          photo={photo}
          onChangeBoxStyle={setBoxStyle}
          onChangeSenderName={setSenderName}
          onChangeRecipientUsername={setRecipientUsername}
          onChangeWish={setWish}
          onChangePhoto={setPhoto}
          onBack={() => setStep('decorate')}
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
            wish,
          }}
          photo={photo}
          onBack={() => setStep('gift')}
          onMakeAnother={resetForNewTree}
        />
      )}
      <MusicFab />
    </main>
    </>
  );
}

export default App;
