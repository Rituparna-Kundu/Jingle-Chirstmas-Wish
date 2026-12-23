import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { startChristmasMusic, stopChristmasMusic } from '../lib/christmasMusic';
import { isSupabaseConfigured, saveGiftTree } from '../lib/giftRepository';
import { EXPIRY_DISPLAY_TEXT } from '../lib/security';
import type { GiftTreeDraft, GiftTreeRecord, ProcessedPhoto } from '../types';
import { GiftRevealModal } from './GiftRevealModal';
import { TreeCanvas } from './TreeCanvas';

interface PreviewShareScreenProps {
  draft: GiftTreeDraft;
  photo: ProcessedPhoto | null;
  onBack: () => void;
  onMakeAnother: () => void;
}

export function buildShareUrl(linkCode: string): string {
  const url = new URL(window.location.href);
  url.pathname = `/g/${encodeURIComponent(linkCode)}`;
  url.search = '';
  url.hash = '';
  return url.toString();
}

export function PreviewShareScreen({
  draft,
  photo,
  onBack,
  onMakeAnother,
}: PreviewShareScreenProps) {
  const [giftOpen, setGiftOpen] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);

  useEffect(() => {
    return () => {
      stopChristmasMusic();
    };
  }, []);

  const [savingStatus, setSavingStatus] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [uploadedPhotoPath, setUploadedPhotoPath] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<GiftTreeRecord | null>(null);
  const [copied, setCopied] = useState(false);

  const shareUrl = savedRecord ? buildShareUrl(savedRecord.linkCode) : null;
  const supabaseReady = isSupabaseConfigured();

  const handleTapGift = () => {
    void startChristmasMusic().then((started) => {
      if (started) setMusicPlaying(true);
    });
    setGiftOpen(true);
    window.setTimeout(() => {
      setShowCard(true);
    }, 420);
  };

  const handleToggleMusic = async () => {
    if (musicPlaying) {
      stopChristmasMusic();
      setMusicPlaying(false);
    } else {
      const started = await startChristmasMusic();
      setMusicPlaying(started);
    }
  };

  const handleCreateShareLink = async () => {
    setSaveError(null);
    setSavingStatus('Preparing your gift…');

    try {
      const result = await saveGiftTree(draft, photo, uploadedPhotoPath, {
        onStatus: (msg) => setSavingStatus(msg),
      });
      setUploadedPhotoPath(result.uploadedPath);
      setSavedRecord(result.record);
      setSavingStatus(null);
    } catch (err) {
      setSavingStatus(null);
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while saving. Your design is safe — please retry.'
      );
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy your gift link:', shareUrl);
    }
  };

  return (
    <div className="screen">
      <header className="top-bar">
        {!savedRecord ? (
          <button type="button" className="back-btn" onClick={onBack} disabled={Boolean(savingStatus)}>
            <ArrowLeft size={18} />
            <span>Edit Gift</span>
          </button>
        ) : (
          <span className="step-pill step-pill--success">Ready to share</span>
        )}
        <span className="step-pill">Step 3 of 3</span>
      </header>

      <h1 className="page-title">
        {savedRecord ? 'Your gift is wrapped!' : 'Preview your gift'}
      </h1>

      <div className="canvas-card">
        <TreeCanvas
          treeStyle={draft.treeStyle}
          decorations={draft.decorations}
          boxStyle={draft.boxStyle}
          giftInteractive
          giftOpen={giftOpen}
          giftLabel={giftOpen ? undefined : 'Tap gift to preview'}
          onOpenGift={handleTapGift}
        />
      </div>

      {!savedRecord ? (
        <>
          <div className="notice-box">
            <ShieldAlert size={18} className="notice-box__icon" aria-hidden="true" />
            <div>
              <p className="notice-box__title">Before you share</p>
              <p className="notice-box__text">
                Anyone with the link can open the gift, read your wish, and see the photo.
                Gifts and photos are deleted after {EXPIRY_DISPLAY_TEXT}.
              </p>
            </div>
          </div>

          {saveError && (
            <div className="error-card" role="alert">
              <p>{saveError}</p>
            </div>
          )}

          <div className="sticky-cta">
            <button
              type="button"
              className="primary-btn"
              onClick={handleCreateShareLink}
              disabled={Boolean(savingStatus)}
            >
              {savingStatus ? (
                <span>{savingStatus}</span>
              ) : saveError ? (
                <>
                  <RefreshCw size={18} />
                  <span>Retry Creating Link</span>
                </>
              ) : (
                <span>Create Share Link</span>
              )}
            </button>
          </div>
        </>
      ) : (
        <>
          {/* Direct gift link & privacy reminder */}
          <section className="share-card">
            <label htmlFor="share-link-input" className="field-label">
              Your private gift link
            </label>
            <div className="share-url-row">
              <input
                id="share-link-input"
                type="text"
                readOnly
                value={shareUrl ?? ''}
                className="share-url-input"
                onClick={(e) => e.currentTarget.select()}
              />
            </div>

            <div className="notice-box notice-box--compact">
              <ShieldAlert size={16} className="notice-box__icon" aria-hidden="true" />
              <p className="notice-box__text">
                Anyone with this link can open the gift. Gifts and photos are deleted after{' '}
                {EXPIRY_DISPLAY_TEXT}.
              </p>
            </div>

            {!supabaseReady && (
              <div className="mode-pill">
                <Globe size={14} aria-hidden="true" />
                <span>
                  Local browser mode active — add Supabase keys when you&apos;re ready so friends on other phones can open the link.
                </span>
              </div>
            )}

            <div className="share-secondary-row">
              <button type="button" className="ghost-link-btn" onClick={onMakeAnother}>
                Make another tree
              </button>
            </div>
          </section>

          <div className="sticky-cta">
            <button type="button" className="primary-btn" onClick={handleCopy}>
              {copied ? (
                <>
                  <Check size={19} />
                  <span>Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={19} />
                  <span>Copy Share Link</span>
                </>
              )}
            </button>
          </div>
        </>
      )}

      {showCard && (
        <GiftRevealModal
          senderName={draft.senderName}
          wish={draft.wish}
          photoUrl={photo?.previewUrl ?? null}
          musicPlaying={musicPlaying}
          onToggleMusic={handleToggleMusic}
          onClose={() => {
            stopChristmasMusic();
            setMusicPlaying(false);
            setShowCard(false);
            setGiftOpen(false);
          }}
        />
      )}
    </div>
  );
}
