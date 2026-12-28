import { Gift, Sparkles, X } from 'lucide-react';
import { formatCreatorNotificationCopy } from '../lib/wishNotifications';
import type { CreatorNotification } from '../types';

export interface CreatorToastItem {
  id: string;
  notification: CreatorNotification;
}

interface CreatorNotificationToastProps {
  toasts: CreatorToastItem[];
  onOpenGiftLink: (linkCode: string) => void;
  onDismiss: (id: string) => void;
}

export function CreatorNotificationToast({
  toasts,
  onOpenGiftLink,
  onDismiss,
}: CreatorNotificationToastProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="wish-toast-stack"
      role="status"
      aria-live="polite"
      aria-label="Gift notifications"
    >
      {toasts.map(({ id, notification }) => {
        const copy = formatCreatorNotificationCopy(
          notification.eventType,
          notification.actorName
        );
        const canOpenReply = notification.eventType === 'tree_reply' && Boolean(notification.replyLinkCode);
        return (
          <div key={id} className="wish-toast">
            <div className="wish-toast__icon" aria-hidden="true">
              {notification.eventType === 'tree_reply' ? (
                <Sparkles size={18} />
              ) : (
                <Gift size={18} />
              )}
            </div>

            <div className="wish-toast__body">
              <div className="wish-toast__title">{copy.title}</div>
              <p className="wish-toast__snippet">{copy.subtitle}</p>
            </div>

            <div className="wish-toast__actions">
              {canOpenReply && notification.replyLinkCode && (
                <button
                  type="button"
                  className="wish-toast__open-btn"
                  onClick={() => {
                    onDismiss(id);
                    onOpenGiftLink(notification.replyLinkCode!);
                  }}
                >
                  Open
                </button>
              )}
              <button
                type="button"
                className="wish-toast__close-btn"
                onClick={() => onDismiss(id)}
                aria-label="Dismiss notification"
                title="Dismiss"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
