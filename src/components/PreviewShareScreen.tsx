import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Facebook,
  Globe,
  Instagram,
  MessageCircle,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { startChristmasMusic, stopChristmasMusic } from '../lib/christmasMusic';
import { isSupabaseConfigured, saveGiftTree } from '../lib/giftRepository';
import { EXPIRY_DISPLAY_TEXT } from '../lib/security';
import {
  buildFacebookShareUrl,
  buildWhatsAppShareUrl,
  canShareFiles,
  formatShareMessage,
} from '../lib/shareLinks';
import {
  generateStoryCard,
  type GeneratedStoryCard,
} from '../lib/storyCardGenerator';
import type { GiftTreeDraft, GiftTreeRecord, ProcessedPhoto } from '../types';
import { GIFT_BOX_STYLES } from './GiftBoxArtwork';
import { GiftRevealModal } from './GiftRevealModal';
import { TREE_STYLES } from './TreeArtwork';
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
  const stageRef = useRef<HTMLDivElement | null>(null);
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

  // 9:16 Story / Status Card state
  const [includeWishOnCard, setIncludeWishOnCard] = useState(true);
  const [storyCard, setStoryCard] = useState<GeneratedStoryCard | null>(null);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [shareTip, setShareTip] = useState<string | null>(null);

  const shareUrl = savedRecord ? buildShareUrl(savedRecord.linkCode) : null;
  const supabaseReady = isSupabaseConfigured();
  const supportsFileShare = canShareFiles();

  // Revoke object URLs on unmount or card regeneration
  useEffect(() => {
    return () => {
      if (storyCard?.previewUrl) {
        URL.revokeObjectURL(storyCard.previewUrl);
      }
    };
  }, [storyCard?.previewUrl]);

  const buildCardImage = useCallback(
    async (url: string, withWish: boolean): Promise<GeneratedStoryCard> => {
      const styleInfo = TREE_STYLES.find((s) => s.id === draft.treeStyle) ?? TREE_STYLES[0];
      const boxInfo = GIFT_BOX_STYLES.find((s) => s.id === draft.boxStyle);
      const treeSvg = stageRef.current?.querySelector('svg[data-export-role="tree-svg"]') as SVGSVGElement | null;
      const giftSvg = boxInfo?.imageSrc
        ? null
        : (stageRef.current?.querySelector('.gift-hotspot svg') as SVGSVGElement | null);

      return generateStoryCard({
        treeImageSrc: styleInfo.imageSrc,
        treeSvgElement: treeSvg,
        giftSvgElement: giftSvg,
        giftImageSrc: boxInfo?.imageSrc ?? null,
        senderName: draft.senderName,
        wish: draft.wish,
        shareUrl: url,
        includeWishOnCard: withWish,
      });
    },
    [draft.senderName, draft.treeStyle, draft.wish]
  );

  // Auto-generate the 9:16 Story/Status preview card when saved or toggle changes
  useEffect(() => {
    if (!shareUrl) return;
    let cancelled = false;

    async function render() {
      setCardBusy(true);
      setCardError(null);
      try {
        const nextCard = await buildCardImage(shareUrl!, includeWishOnCard);
        if (cancelled) {
          URL.revokeObjectURL(nextCard.previewUrl);
          return;
        }
        setStoryCard(nextCard);
      } catch (err) {
        if (!cancelled) {
          setCardError(err instanceof Error ? err.message : 'Could not build story image.');
        }
      } finally {
        if (!cancelled) setCardBusy(false);
      }
    }

    void render();
    return () => {
      cancelled = true;
    };
  }, [buildCardImage, includeWishOnCard, shareUrl]);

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

  const copyTextSilently = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    const ok = await copyTextSilently(shareUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      window.prompt('Copy your gift link:', shareUrl);
    }
  };

  const downloadCardFile = (card: GeneratedStoryCard) => {
    const a = document.createElement('a');
    a.href = card.previewUrl;
    a.download = card.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const ensureCard = async (): Promise<GeneratedStoryCard | null> => {
    if (storyCard) return storyCard;
    if (!shareUrl) return null;
    setCardBusy(true);
    setCardError(null);
    try {
      const next = await buildCardImage(shareUrl, includeWishOnCard);
      setStoryCard(next);
      return next;
    } catch (err) {
      setCardError(err instanceof Error ? err.message : 'Could not build story image.');
      return null;
    } finally {
      setCardBusy(false);
    }
  };

  const handleWhatsAppChat = () => {
    if (!shareUrl) return;
    const waUrl = buildWhatsAppShareUrl(
      draft.senderName,
      shareUrl,
      includeWishOnCard ? draft.wish : undefined
    );
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleFacebookShare = async () => {
    if (!shareUrl) return;
    await copyTextSilently(shareUrl);
    const fbUrl = buildFacebookShareUrl(draft.senderName, shareUrl);
    window.open(fbUrl, '_blank', 'noopener,noreferrer');
    setShareTip('Facebook share opened (link also copied in case you want to paste it in a Story).');
  };

  const handleShareStoryImage = async (platform: 'instagram' | 'whatsapp-status') => {
    if (!shareUrl) return;
    const card = await ensureCard();
    if (!card) return;

    const didCopy = await copyTextSilently(shareUrl);
    const message = formatShareMessage(
      draft.senderName,
      shareUrl,
      includeWishOnCard ? draft.wish : undefined
    );

    if (supportsFileShare) {
      try {
        await navigator.share({
          files: [card.file],
          title: `A Christmas tree from ${draft.senderName}`,
          text: message,
        });
        setShareTip(
          platform === 'instagram'
            ? didCopy
              ? 'Link copied — paste it into Instagram Story’s Link sticker!'
              : 'Tip: add your gift link using Instagram Story’s Link sticker.'
            : 'Image shared! Paste your link in the Status caption so friends can open the gift.'
        );
        return;
      } catch {
        // User canceled share sheet — don't auto-force download
        return;
      }
    }

    // Desktop / non-file-share fallback: download crisp 1080×1920 PNG + copy link
    downloadCardFile(card);
    setShareTip(
      platform === 'instagram'
        ? `Story image saved${didCopy ? ' & link copied' : ''}! Upload it to Instagram Story and paste your link into the Link sticker.`
        : `Status image saved${didCopy ? ' & link copied' : ''}! Post it to WhatsApp Status and paste the link in your caption.`
    );
  };

  const handleDownloadOnly = async () => {
    const card = await ensureCard();
    if (!card) return;
    downloadCardFile(card);
    setShareTip('Saved 9:16 image — ready for Instagram Stories, WhatsApp Status, or Facebook!');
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

      {/* Keep live tree stage mounted so image export captures exact ornaments */}
      <div className={savedRecord ? 'canvas-card canvas-card--compact' : 'canvas-card'}>
        <TreeCanvas
          stageRef={stageRef}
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
          {/* Social Story / Status Share Card Studio */}
          <section className="share-card" aria-label="Share your tree and wish">
            <div className="share-studio-header">
              <div className="share-studio-title">
                <Sparkles size={15} aria-hidden="true" />
                <span>Share tree, wish &amp; link</span>
              </div>
              <label className="wish-toggle">
                <input
                  type="checkbox"
                  checked={includeWishOnCard}
                  onChange={(e) => setIncludeWishOnCard(e.target.checked)}
                />
                <span>Show wish on card</span>
              </label>
            </div>

            <div className="story-preview-row">
              <div className="story-thumb-frame">
                {cardBusy ? (
                  <div className="story-thumb-placeholder">Creating card…</div>
                ) : storyCard ? (
                  <img
                    src={storyCard.previewUrl}
                    alt="9:16 share card for Instagram Story and WhatsApp Status"
                    className="story-thumb-img"
                  />
                ) : (
                  <div className="story-thumb-placeholder">Card preview</div>
                )}
              </div>

              <div className="social-grid">
                <button
                  type="button"
                  className="social-btn social-btn--whatsapp"
                  onClick={handleWhatsAppChat}
                >
                  <MessageCircle size={18} />
                  <span>WhatsApp Chat</span>
                </button>
                <button
                  type="button"
                  className="social-btn social-btn--status"
                  onClick={() => handleShareStoryImage('whatsapp-status')}
                  disabled={cardBusy}
                >
                  <Share2 size={18} />
                  <span>WhatsApp Status</span>
                </button>
                <button
                  type="button"
                  className="social-btn social-btn--instagram"
                  onClick={() => handleShareStoryImage('instagram')}
                  disabled={cardBusy}
                >
                  <Instagram size={18} />
                  <span>Instagram Story</span>
                </button>
                <button
                  type="button"
                  className="social-btn social-btn--facebook"
                  onClick={handleFacebookShare}
                >
                  <Facebook size={18} />
                  <span>Facebook</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              className="secondary-btn secondary-btn--full"
              onClick={handleDownloadOnly}
              disabled={cardBusy}
            >
              <Download size={16} />
              <span>Save 9:16 Story Image (PNG)</span>
            </button>

            {shareTip && (
              <p className="share-tip" role="status">
                {shareTip}
              </p>
            )}
            {cardError && (
              <p className="inline-error" role="alert">
                {cardError}
              </p>
            )}
          </section>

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
