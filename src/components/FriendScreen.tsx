import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gift, Music, Sparkles } from 'lucide-react';
import { fetchGiftTree } from '../lib/giftRepository';
import { EXPIRY_DISPLAY_TEXT } from '../lib/security';
import type { GiftTreeRecord } from '../types';
import { GiftRevealModal } from './GiftRevealModal';
import { SocialStatusShareCard } from './SocialStatusShareCard';
import { TreeCanvas } from './TreeCanvas';

interface FriendScreenProps {
  linkCode: string;
  musicPlaying: boolean;
  onToggleMusic: () => void;
  onGiftOpened: () => void;
  onMakeOwnTree: (replyToLinkCode: string) => void;
  onBackToInbox?: () => void;
  onTreeVisibilityChange?: (visible: boolean) => void;
  unreadWishCount?: number;
}

export function FriendScreen({
  linkCode,
  musicPlaying,
  onToggleMusic,
  onGiftOpened,
  onMakeOwnTree,
  onBackToInbox,
  onTreeVisibilityChange,
  unreadWishCount = 0,
}: FriendScreenProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gift, setGift] = useState<GiftTreeRecord | null>(null);
  const [giftOpen, setGiftOpen] = useState(false);
  const [showCard, setShowCard] = useState(false);

  useEffect(() => {
    onTreeVisibilityChange?.(!loading && !error && Boolean(gift));
  }, [loading, error, gift, onTreeVisibilityChange]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      setGiftOpen(false);
      setShowCard(false);

      try {
        const result = await fetchGiftTree(linkCode);
        if (cancelled) return;
        if (!result) {
          setError('This Christmas gift could not be found or has expired.');
        } else {
          setGift(result);
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not open this gift right now.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [linkCode]);

  const handleOpenGift = () => {
    setGiftOpen(true);
    onGiftOpened();
    window.setTimeout(() => {
      setShowCard(true);
    }, 520);
  };

  const handleMakeOwnTree = () => {
    onMakeOwnTree(linkCode);
  };

  const shareUrl = (() => {
    const url = new URL(window.location.href);
    url.pathname = `/g/${encodeURIComponent(linkCode)}`;
    url.search = '';
    url.hash = '';
    return url.toString();
  })();

  const handleJumpToStatusShare = () => {
    setShowCard(false);
    setGiftOpen(false);
    window.setTimeout(() => {
      document.getElementById('status-share-card')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
  };

  if (loading) {
    return (
      <div className="screen screen--centered">
        <div className="loading-card">
          <Gift size={32} className="pulse-icon" />
          <p>Unwrapping your Christmas tree…</p>
        </div>
      </div>
    );
  }

  if (error || !gift) {
    return (
      <div className="screen screen--centered">
        <div className="empty-state-card">
          <Gift size={36} className="empty-state-icon" />
          <h1 className="page-title">Gift not available</h1>
          <p className="empty-state-text">
            {error || `This gift link may be incomplete or past ${EXPIRY_DISPLAY_TEXT}.`}
          </p>
        </div>

        <div className="sticky-cta">
          <button type="button" className="primary-btn" onClick={handleMakeOwnTree}>
            <Sparkles size={18} />
            <span>Make Your Own Tree</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen screen--enter">
      <header className="top-bar top-bar--friend">
        <div className="friend-header">
          {onBackToInbox ? (
            <button
              type="button"
              className="back-btn"
              onClick={onBackToInbox}
            >
              <ArrowLeft size={16} />
              <span>My Wishes</span>
              {unreadWishCount > 0 && (
                <span className="unread-badge">
                  {unreadWishCount > 99 ? '99+' : unreadWishCount}
                </span>
              )}
            </button>
          ) : (
            <span className="step-pill">
              <Sparkles size={13} aria-hidden="true" />
              <span>Christmas Greeting</span>
            </span>
          )}
          <h1 className="page-title">A tree from {gift.senderName}</h1>
        </div>
      </header>

      <div className="canvas-card">
        <TreeCanvas
          stageRef={stageRef}
          treeStyle={gift.treeStyle}
          decorations={gift.decorations}
          boxStyle={gift.boxStyle}
          giftInteractive
          giftOpen={giftOpen}
          giftLabel={giftOpen ? undefined : 'Tap to open gift'}
          onOpenGift={handleOpenGift}
        />
        <p className="canvas-hint">
          <Music size={14} aria-hidden="true" />
          <span>
            Tap the gift under the tree to hear &ldquo;We Wish You a Merry Christmas&rdquo; &amp; read {gift.senderName}&apos;s wish.
          </span>
        </p>

        <button
          type="button"
          className="secondary-btn secondary-btn--full"
          style={{ marginTop: 10 }}
          onClick={handleOpenGift}
        >
          <Gift size={16} />
          <span>Open Gift &amp; Read Wish</span>
        </button>
      </div>

      <SocialStatusShareCard
        stageRef={stageRef}
        treeStyle={gift.treeStyle}
        boxStyle={gift.boxStyle}
        senderName={gift.senderName}
        wish={gift.wish}
        shareUrl={shareUrl}
      />

      {/* One main button per screen */}
      <div className="sticky-cta">
        <button type="button" className="primary-btn" onClick={handleMakeOwnTree}>
          <Sparkles size={18} />
          <span>Make Your Own Tree</span>
        </button>
      </div>

      {showCard && (
        <GiftRevealModal
          senderName={gift.senderName}
          wish={gift.wish}
          photoUrl={gift.photoUrl}
          musicPlaying={musicPlaying}
          onToggleMusic={onToggleMusic}
          onShareToStatus={handleJumpToStatusShare}
          onClose={() => {
            setShowCard(false);
            setGiftOpen(false);
          }}
        />
      )}
    </div>
  );
}
