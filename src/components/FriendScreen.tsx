import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gift, Music, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { startChristmasMusic, stopChristmasMusic } from '../lib/christmasMusic';
import { fetchGiftTree } from '../lib/giftRepository';
import { EXPIRY_DISPLAY_TEXT } from '../lib/security';
import type { GiftTreeRecord } from '../types';
import { GiftRevealModal } from './GiftRevealModal';
import { SocialStatusShareCard } from './SocialStatusShareCard';
import { TreeCanvas } from './TreeCanvas';

interface FriendScreenProps {
  linkCode: string;
  onMakeOwnTree: () => void;
  onBackToInbox?: () => void;
}

export function FriendScreen({ linkCode, onMakeOwnTree, onBackToInbox }: FriendScreenProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gift, setGift] = useState<GiftTreeRecord | null>(null);
  const [giftOpen, setGiftOpen] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);

  // Stop music cleanly when leaving the friend view
  useEffect(() => {
    return () => {
      stopChristmasMusic();
    };
  }, []);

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
          // Attempt gentle autoplay; browsers may block until the friend taps the gift
          const started = await startChristmasMusic();
          if (!cancelled && started) {
            setMusicPlaying(true);
          }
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

  const handleToggleMusic = async () => {
    if (musicPlaying) {
      stopChristmasMusic();
      setMusicPlaying(false);
    } else {
      const started = await startChristmasMusic();
      setMusicPlaying(started);
    }
  };

  const handleOpenGift = () => {
    // Start "We Wish You a Merry Christmas" immediately on the gift tap gesture
    void startChristmasMusic().then((started) => {
      if (started) setMusicPlaying(true);
    });
    setGiftOpen(true);
    window.setTimeout(() => {
      setShowCard(true);
    }, 450);
  };

  const handleMakeOwnTree = () => {
    stopChristmasMusic();
    setMusicPlaying(false);
    onMakeOwnTree();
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
    <div className="screen">
      <header className="top-bar top-bar--friend">
        <div className="friend-header">
          {onBackToInbox ? (
            <button
              type="button"
              className="back-btn"
              onClick={() => {
                stopChristmasMusic();
                setMusicPlaying(false);
                onBackToInbox();
              }}
            >
              <ArrowLeft size={16} />
              <span>My Wishes</span>
            </button>
          ) : (
            <span className="step-pill">
              <Sparkles size={13} aria-hidden="true" />
              <span>Christmas Greeting</span>
            </span>
          )}
          <h1 className="page-title">A tree from {gift.senderName}</h1>
        </div>

        <button
          type="button"
          className={`music-pill ${musicPlaying ? 'music-pill--playing' : ''}`}
          onClick={handleToggleMusic}
          aria-label={
            musicPlaying
              ? 'Mute We Wish You a Merry Christmas'
              : 'Play We Wish You a Merry Christmas'
          }
          title="We Wish You a Merry Christmas"
        >
          {musicPlaying ? <Volume2 size={16} /> : <VolumeX size={16} />}
          <span>{musicPlaying ? 'Music On' : 'Play Music'}</span>
        </button>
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
          onToggleMusic={handleToggleMusic}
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
