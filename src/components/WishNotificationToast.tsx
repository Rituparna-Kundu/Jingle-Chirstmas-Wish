import { Gift, Sparkles, X } from 'lucide-react';
import type { GiftTreeRecord } from '../types';

export interface WishToastItem {
  id: string;
  wish: GiftTreeRecord;
}

interface WishNotificationToastProps {
  toasts: WishToastItem[];
  onOpenWish: (wish: GiftTreeRecord) => void;
  onDismiss: (id: string) => void;
}

export function WishNotificationToast({
  toasts,
  onOpenWish,
  onDismiss,
}: WishNotificationToastProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="wish-toast-stack" role="status" aria-live="polite" aria-label="New wish notifications">
      {toasts.map(({ id, wish }) => (
        <div key={id} className="wish-toast">
          <div className="wish-toast__icon" aria-hidden="true">
            <Gift size={18} />
          </div>

          <div className="wish-toast__body">
            <div className="wish-toast__title">
              <Sparkles size={13} aria-hidden="true" />
              <span>New wish from {wish.senderName}</span>
            </div>
            <p className="wish-toast__snippet">{wish.wish}</p>
          </div>

          <div className="wish-toast__actions">
            <button
              type="button"
              className="wish-toast__open-btn"
              onClick={() => onOpenWish(wish)}
            >
              Open
            </button>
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
      ))}
    </div>
  );
}
