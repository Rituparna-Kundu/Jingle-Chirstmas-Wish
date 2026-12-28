import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  Copy,
  Eye,
  EyeOff,
  Gift,
  Globe,
  LogOut,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  fetchReceivedWishes,
  isSupabaseConfigured,
  normalizeUsername,
  registerAccount,
  signInAccount,
} from '../lib/authRepository';
import {
  getBrowserNotificationPermission,
  getNotificationPreference,
  requestBrowserNotificationPermission,
  setNotificationPreference,
} from '../lib/wishNotifications';
import type { ActiveInboxAuth, GiftTreeRecord } from '../types';
import { GiftBoxSvg } from './GiftBoxArtwork';

interface InboxScreenProps {
  auth: ActiveInboxAuth | null;
  onAuthChange: (next: ActiveInboxAuth | null) => void;
  onOpenGift: (gift: GiftTreeRecord) => void;
  onBackToDecorate: () => void;
  unreadLinkCodes?: Set<string>;
  onWishesSynced?: (wishes: GiftTreeRecord[]) => void;
  onMarkAllRead?: () => void;
  refreshSignal?: number;
}

export function buildPersonalWishLink(username: string): string {
  const url = new URL(window.location.href);
  url.pathname = `/u/${encodeURIComponent(username)}`;
  url.search = '';
  url.hash = '';
  return url.toString();
}

function formatReceivedDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function InboxScreen({
  auth,
  onAuthChange,
  onOpenGift,
  onBackToDecorate,
  unreadLinkCodes,
  onWishesSynced,
  onMarkAllRead,
  refreshSignal = 0,
}: InboxScreenProps) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [wishes, setWishes] = useState<GiftTreeRecord[]>([]);
  const [loadingWishes, setLoadingWishes] = useState(false);
  const [wishesError, setWishesError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [notifPermission, setNotifPermission] = useState(() => getBrowserNotificationPermission());
  const [notifEnabled, setNotifEnabled] = useState(() => getNotificationPreference());
  const supabaseReady = isSupabaseConfigured();

  const loadWishes = useCallback(
    async (creds: ActiveInboxAuth) => {
      setLoadingWishes(true);
      setWishesError(null);
      try {
        const list = await fetchReceivedWishes(creds.username, creds.password);
        setWishes(list);
        onWishesSynced?.(list);
      } catch (err) {
        setWishesError(
          err instanceof Error ? err.message : 'Could not load your wishes right now.'
        );
      } finally {
        setLoadingWishes(false);
      }
    },
    [onWishesSynced]
  );

  useEffect(() => {
    if (auth) {
      void loadWishes(auth);
    } else {
      setWishes([]);
    }
  }, [auth, loadWishes, refreshSignal]);

  const handleToggleAlerts = async () => {
    if (notifPermission === 'unsupported' || notifPermission === 'denied') {
      return;
    }
    if (notifPermission === 'default') {
      const nextPerm = await requestBrowserNotificationPermission();
      setNotifPermission(nextPerm);
      setNotifEnabled(nextPerm === 'granted');
      return;
    }
    const nextEnabled = !notifEnabled;
    setNotificationPreference(nextEnabled);
    setNotifEnabled(nextEnabled);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);

    try {
      const cleanUser = normalizeUsername(usernameInput);
      if (mode === 'register') {
        const account = await registerAccount(cleanUser, passwordInput);
        onAuthChange({ username: account.username, password: passwordInput });
      } else {
        const account = await signInAccount(cleanUser, passwordInput);
        onAuthChange({ username: account.username, password: passwordInput });
      }
      setPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not complete sign in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCopyMyLink = async () => {
    if (!auth) return;
    const link = buildPersonalWishLink(auth.username);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      window.prompt('Copy your personal wish link:', link);
    }
  };

  const handleShareMyLinkWhatsApp = () => {
    if (!auth) return;
    const link = buildPersonalWishLink(auth.username);
    const text = `🎄 Decorate a Christmas tree & send me a wish here!\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSignOut = () => {
    onAuthChange(null);
    setUsernameInput('');
    setPasswordInput('');
    setWishes([]);
    setWishesError(null);
    setAuthError(null);
  };

  if (!auth) {
    return (
      <div className="screen screen--enter">
        <header className="top-bar">
          <button type="button" className="back-btn" onClick={onBackToDecorate}>
            <ArrowLeft size={18} />
            <span>Decorate</span>
          </button>
          <span className="step-pill">My Wishes</span>
        </header>

        <h1 className="page-title">
          {mode === 'signin' ? 'Sign in to your wishes' : 'Create your wish account'}
        </h1>

        <div className="auth-tabs" role="tablist" aria-label="Account mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            className={`style-pill ${mode === 'signin' ? 'style-pill--active' : ''}`}
            onClick={() => {
              setMode('signin');
              setAuthError(null);
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`style-pill ${mode === 'register' ? 'style-pill--active' : ''}`}
            onClick={() => {
              setMode('register');
              setAuthError(null);
            }}
          >
            Create Account
          </button>
        </div>

        <form className="form-card" onSubmit={handleSubmit}>
          <div className="field-group">
            <label htmlFor="auth-username" className="field-label">
              Username
            </label>
            <div className="prefixed-input">
              <span className="prefixed-input__at" aria-hidden="true">@</span>
              <input
                id="auth-username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="text-input prefixed-input__field"
                placeholder="e.g., maya"
                maxLength={25}
                value={usernameInput}
                onChange={(e) => {
                  setUsernameInput(e.target.value);
                  if (authError) setAuthError(null);
                }}
              />
            </div>
          </div>

          <div className="field-group">
            <div className="field-label-row">
              <label htmlFor="auth-password" className="field-label">
                4-character password
              </label>
              <span className="char-count">{passwordInput.length}/4</span>
            </div>
            <div className="password-wrap">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="text-input password-input"
                placeholder="••••"
                maxLength={4}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value.slice(0, 4));
                  if (authError) setAuthError(null);
                }}
              />
              <button
                type="button"
                className="password-eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="notice-box notice-box--compact">
            <ShieldAlert size={16} className="notice-box__icon" aria-hidden="true" />
            <p className="notice-box__text">
              {mode === 'register'
                ? 'Choose a simple 4-character password just for this greeting app — do not reuse an important password.'
                : 'Sign in with your username and 4-character password to view all Christmas wishes sent to you.'}
            </p>
          </div>

          {!supabaseReady && (
            <div className="mode-pill">
              <Globe size={14} aria-hidden="true" />
              <span>
                Local browser mode active — accounts and wishes stay only on this device until
                Supabase env keys (<code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_ANON_KEY</code>) are configured.
              </span>
            </div>
          )}

          {authError && (
            <p className="inline-error inline-error--banner" role="alert">
              {authError}
            </p>
          )}

          <button type="submit" className="primary-btn" disabled={authBusy}>
            {authBusy
              ? 'Please wait…'
              : mode === 'register'
                ? 'Create My Wish Inbox'
                : 'Sign In & See Wishes'}
          </button>
        </form>
      </div>
    );
  }

  const personalLink = buildPersonalWishLink(auth.username);

  return (
    <div className="screen screen--enter">
      <header className="top-bar">
        <button type="button" className="back-btn" onClick={onBackToDecorate}>
          <ArrowLeft size={18} />
          <span>Decorate</span>
        </button>
        <button type="button" className="icon-btn icon-btn--ghost" onClick={handleSignOut}>
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </header>

      <div>
        <span className="step-pill step-pill--success">@{auth.username}</span>
        <h1 className="page-title">Received wishes ({wishes.length})</h1>
      </div>

      {/* Personal receive link */}
      <section className="share-card">
        <label htmlFor="personal-wish-link" className="field-label">
          Your personal link to receive trees &amp; wishes
        </label>
        <input
          id="personal-wish-link"
          type="text"
          readOnly
          value={personalLink}
          className="share-url-input"
          onClick={(e) => e.currentTarget.select()}
        />
        <div className="inbox-link-actions">
          <button type="button" className="secondary-btn" onClick={handleCopyMyLink}>
            {copiedLink ? <Check size={16} /> : <Copy size={16} />}
            <span>{copiedLink ? 'Copied!' : 'Copy My Link'}</span>
          </button>
          <button
            type="button"
            className="social-btn social-btn--whatsapp inbox-wa-btn"
            onClick={handleShareMyLinkWhatsApp}
          >
            <MessageCircle size={16} />
            <span>Ask on WhatsApp</span>
          </button>
        </div>
      </section>

      {/* Browser wish alerts toggle */}
      {notifPermission !== 'unsupported' && (
        <div className="inbox-alert-bar">
          <div className="inbox-alert-bar__info">
            {notifPermission === 'granted' && notifEnabled ? (
              <Bell size={15} className="inbox-alert-bar__icon" aria-hidden="true" />
            ) : (
              <BellOff size={15} className="inbox-alert-bar__icon" aria-hidden="true" />
            )}
            <span>
              {notifPermission === 'denied'
                ? 'Browser notifications are blocked in site settings.'
                : notifPermission === 'granted' && notifEnabled
                  ? 'New wish alerts are active.'
                  : 'Get notified whenever a new wish arrives.'}
            </span>
          </div>
          {notifPermission !== 'denied' && (
            <button
              type="button"
              className={`inbox-alert-btn ${
                notifPermission === 'granted' && notifEnabled ? '' : 'inbox-alert-btn--muted'
              }`}
              onClick={() => void handleToggleAlerts()}
            >
              {notifPermission === 'default'
                ? 'Enable Alerts'
                : notifEnabled
                  ? 'Alerts On'
                  : 'Alerts Muted'}
            </button>
          )}
        </div>
      )}

      {/* Wishes list */}
      <section className="wishes-section">
        <div className="field-label-row">
          <span className="field-label">From your friends</span>
          <div className="top-actions">
            {unreadLinkCodes && unreadLinkCodes.size > 0 && onMarkAllRead && (
              <button type="button" className="preset-chip" onClick={onMarkAllRead}>
                <Check size={13} />
                <span>Mark read</span>
              </button>
            )}
            <button
              type="button"
              className="preset-chip"
              onClick={() => void loadWishes(auth)}
              disabled={loadingWishes}
            >
              <RefreshCw size={13} />
              <span>{loadingWishes ? 'Loading…' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {!supabaseReady && (
          <div className="mode-pill">
            <Globe size={14} aria-hidden="true" />
            <span>
              Local browser mode — wishes sent from friends&apos; phones won&apos;t appear here
              until Supabase is configured on this deployment.
            </span>
          </div>
        )}

        {wishesError && (
          <div className="error-card" role="alert">
            <p>{wishesError}</p>
          </div>
        )}

        {loadingWishes && wishes.length === 0 ? (
          <div className="empty-state-card">
            <RefreshCw size={28} className="empty-state-icon" />
            <p className="empty-state-text">Loading your wishes…</p>
          </div>
        ) : !loadingWishes && wishes.length === 0 && !wishesError ? (
          <div className="empty-state-card">
            <Gift size={32} className="empty-state-icon" />
            <p className="empty-state-text">
              No wishes yet! Share your personal link above — every tree sent to{' '}
              <strong>@{auth.username}</strong> will appear right here.
            </p>
          </div>
        ) : (
          <div className="wishes-list">
            {wishes.map((item) => {
              const isUnread = unreadLinkCodes?.has(item.linkCode) ?? false;
              return (
                <button
                  key={item.linkCode}
                  type="button"
                  className={`wish-inbox-card ${isUnread ? 'wish-inbox-card--unread' : ''}`}
                  onClick={() => onOpenGift(item)}
                >
                  <div className="wish-inbox-card__box">
                    <GiftBoxSvg styleId={item.boxStyle} className="wish-inbox-card__svg" />
                  </div>
                  <div className="wish-inbox-card__body">
                    <div className="wish-inbox-card__meta">
                      <span className="wish-inbox-card__sender">From {item.senderName}</span>
                      <div className="top-actions">
                        {isUnread && <span className="wish-new-pill">New</span>}
                        <span className="wish-inbox-card__date">
                          {formatReceivedDate(item.createdAt)}
                        </span>
                      </div>
                    </div>
                    <p className="wish-inbox-card__snippet">{item.wish}</p>
                    <span className="wish-inbox-card__cta">
                      <Sparkles size={13} aria-hidden="true" />
                      <span>Open tree &amp; music</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="sticky-cta">
        <button type="button" className="primary-btn" onClick={onBackToDecorate}>
          <Sparkles size={18} />
          <span>Make a Tree for a Friend</span>
        </button>
      </div>
    </div>
  );
}
