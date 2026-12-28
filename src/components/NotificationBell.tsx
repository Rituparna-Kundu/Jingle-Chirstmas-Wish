import { Bell, BellOff, Check, ExternalLink, Gift, Sparkles, X } from 'lucide-react';
import {
  formatCreatorNotificationCopy,
  getBrowserNotificationPermission,
  getNotificationPreference,
  requestBrowserNotificationPermission,
  setNotificationPreference,
} from '../lib/wishNotifications';
import type { CreatorNotification } from '../types';
import { useEffect, useState } from 'react';

interface NotificationBellProps {
  notifications: CreatorNotification[];
  unreadCount: number;
  loading?: boolean;
  error?: string | null;
  onRefresh: () => void;
  onMarkAllRead: () => void;
  onOpenGiftLink: (linkCode: string) => void;
}

function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffSec = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function NotificationBell({
  notifications,
  unreadCount,
  loading = false,
  error = null,
  onRefresh,
  onMarkAllRead,
  onOpenGiftLink,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState(() => getBrowserNotificationPermission());
  const [pushEnabled, setPushEnabled] = useState(() => getNotificationPreference());

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleToggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        onRefresh();
      }
      return next;
    });
  };

  const handleNotifyMeTap = async () => {
    if (permission === 'unsupported' || permission === 'denied') return;
    if (permission === 'default') {
      const result = await requestBrowserNotificationPermission();
      setPermission(result);
      setPushEnabled(result === 'granted');
      return;
    }
    const next = !pushEnabled;
    setNotificationPreference(next);
    setPushEnabled(next);
  };

  return (
    <>
      <button
        type="button"
        className={`notif-bell-btn ${unreadCount > 0 ? 'notif-bell-btn--has-unread' : ''}`}
        onClick={handleToggleOpen}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        aria-expanded={open}
        title="Notifications"
      >
        <Bell size={19} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="notif-bell-badge" aria-hidden="true">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="notif-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Gift notifications"
          onClick={() => setOpen(false)}
        >
          <div className="notif-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="notif-drawer__header">
              <div>
                <h2 className="notif-drawer__title">Gift Notifications</h2>
                <p className="notif-drawer__sub">Private to this browser</p>
              </div>
              <button
                type="button"
                className="notif-close-btn"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
              >
                <X size={18} />
              </button>
            </div>

            {permission !== 'unsupported' && (
              <div className="notif-push-bar">
                <span className="notif-push-bar__text">
                  {permission === 'denied'
                    ? 'Browser alerts blocked in settings.'
                    : permission === 'granted' && pushEnabled
                      ? 'Browser alerts are on.'
                      : 'Get a pop-up alert even in another tab.'}
                </span>
                {permission !== 'denied' && (
                  <button
                    type="button"
                    className={`notif-push-btn ${
                      permission === 'granted' && pushEnabled ? 'notif-push-btn--active' : ''
                    }`}
                    onClick={() => void handleNotifyMeTap()}
                  >
                    {permission === 'granted' && pushEnabled ? (
                      <>
                        <Bell size={13} />
                        <span>Alerts On</span>
                      </>
                    ) : permission === 'granted' ? (
                      <>
                        <BellOff size={13} />
                        <span>Turn On</span>
                      </>
                    ) : (
                      <>
                        <Bell size={13} />
                        <span>Notify me</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {unreadCount > 0 && (
              <div className="notif-drawer__actions">
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => {
                    onMarkAllRead();
                  }}
                >
                  <Check size={13} />
                  <span>Mark all read</span>
                </button>
              </div>
            )}

            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}

            <div className="notif-list">
              {loading && notifications.length === 0 ? (
                <p className="notif-empty">Checking for updates…</p>
              ) : notifications.length === 0 ? (
                <div className="notif-empty">
                  <Gift size={26} aria-hidden="true" />
                  <p>
                    No notifications yet. You&apos;ll see an alert here when someone opens your
                    gift for the first time or makes a tree back for you.
                  </p>
                </div>
              ) : (
                notifications.map((item) => {
                  const copy = formatCreatorNotificationCopy(item.eventType, item.actorName);
                  const isUnread = !item.readAt;
                  const targetCode = item.replyLinkCode || item.giftLinkCode;
                  return (
                    <div
                      key={item.id}
                      className={`notif-item ${isUnread ? 'notif-item--unread' : ''}`}
                    >
                      <div className="notif-item__icon" aria-hidden="true">
                        {item.eventType === 'tree_reply' ? (
                          <Sparkles size={16} />
                        ) : (
                          <Gift size={16} />
                        )}
                      </div>
                      <div className="notif-item__body">
                        <div className="notif-item__top">
                          <span className="notif-item__title">{copy.title}</span>
                          <span className="notif-item__time">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                        <p className="notif-item__sub">{copy.subtitle}</p>
                        {item.eventType === 'tree_reply' && (
                          <button
                            type="button"
                            className="notif-item__action"
                            onClick={() => {
                              setOpen(false);
                              onOpenGiftLink(targetCode);
                            }}
                          >
                            <span>Open their tree</span>
                            <ExternalLink size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
