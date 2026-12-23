import { useCallback, useEffect, useState, type RefObject } from 'react';
import { Download, Facebook, Instagram, Share2, Sparkles } from 'lucide-react';
import {
  canShareFiles,
} from '../lib/shareLinks';
import {
  generateStoryCard,
  type GeneratedStoryCard,
} from '../lib/storyCardGenerator';
import type { GiftBoxStyleId, TreeStyleId } from '../types';
import { GIFT_BOX_STYLES } from './GiftBoxArtwork';
import { TREE_STYLES } from './TreeArtwork';

interface SocialStatusShareCardProps {
  stageRef: RefObject<HTMLDivElement | null>;
  treeStyle: TreeStyleId;
  boxStyle: GiftBoxStyleId;
  senderName: string;
  wish: string;
  shareUrl: string;
}

export function SocialStatusShareCard({
  stageRef,
  treeStyle,
  boxStyle,
  senderName,
  wish,
  shareUrl,
}: SocialStatusShareCardProps) {
  const [includeWishOnCard, setIncludeWishOnCard] = useState(true);
  const [storyCard, setStoryCard] = useState<GeneratedStoryCard | null>(null);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [shareTip, setShareTip] = useState<string | null>(null);

  const supportsFileShare = canShareFiles();

  useEffect(() => {
    return () => {
      if (storyCard?.previewUrl) {
        URL.revokeObjectURL(storyCard.previewUrl);
      }
    };
  }, [storyCard?.previewUrl]);

  const buildCardImage = useCallback(
    async (url: string, withWish: boolean): Promise<GeneratedStoryCard> => {
      const styleInfo = TREE_STYLES.find((s) => s.id === treeStyle) ?? TREE_STYLES[0];
      const boxInfo = GIFT_BOX_STYLES.find((s) => s.id === boxStyle);
      const treeSvg = stageRef.current?.querySelector(
        'svg[data-export-role="tree-svg"]'
      ) as SVGSVGElement | null;
      const giftSvg = boxInfo?.imageSrc
        ? null
        : (stageRef.current?.querySelector('.gift-hotspot svg') as SVGSVGElement | null);

      return generateStoryCard({
        treeImageSrc: styleInfo.imageSrc,
        treeSvgElement: treeSvg,
        giftSvgElement: giftSvg,
        giftImageSrc: boxInfo?.imageSrc ?? null,
        senderName,
        wish,
        shareUrl: url,
        includeWishOnCard: withWish,
      });
    },
    [boxStyle, senderName, stageRef, treeStyle, wish]
  );

  useEffect(() => {
    let cancelled = false;

    async function render() {
      setCardBusy(true);
      setCardError(null);
      try {
        const nextCard = await buildCardImage(shareUrl, includeWishOnCard);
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

  const copyTextSilently = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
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

  const handleShareStoryImage = async (
    platform: 'instagram' | 'whatsapp-status' | 'facebook'
  ) => {
    const card = await ensureCard();
    if (!card) return;

    const didCopy = await copyTextSilently(shareUrl);

    if (supportsFileShare) {
      try {
        // Share image-only so mobile OS share sheets surface Instagram Stories,
        // Facebook Stories, and WhatsApp Status instead of text-only targets.
        await navigator.share({
          files: [card.file],
          title: `A Christmas tree from ${senderName}`,
        });
        setShareTip(
          platform === 'instagram'
            ? didCopy
              ? 'Link copied — paste it into Instagram Story’s Link sticker!'
              : 'Tip: add the gift link using Instagram Story’s Link sticker.'
            : platform === 'facebook'
              ? didCopy
                ? 'Image shared! Paste the copied link into your Facebook Story if you want.'
                : 'Image shared to Facebook Story!'
              : 'Image shared! Paste the link in your Status caption if you want.'
        );
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Fall through to download fallback if the browser/OS rejected file sharing
      }
    }

    downloadCardFile(card);
    setShareTip(
      platform === 'instagram'
        ? `Story image saved${didCopy ? ' & link copied' : ''}! Open Instagram Story, pick this image, and paste the link into the Link sticker.`
        : platform === 'facebook'
          ? `Story image saved${didCopy ? ' & link copied' : ''}! Open Facebook Story, pick this image, and paste the link.`
          : `Status image saved${didCopy ? ' & link copied' : ''}! Post it to WhatsApp Status and paste the link in your caption.`
    );
  };

  const handleDownloadOnly = async () => {
    const card = await ensureCard();
    if (!card) return;
    downloadCardFile(card);
    setShareTip('Saved 9:16 image — ready for WhatsApp Status, Instagram Stories, or Facebook!');
  };

  return (
    <section
      id="status-share-card"
      className="share-card"
      aria-label="Share to your social status"
    >
      <div className="share-studio-header">
        <div className="share-studio-title">
          <Sparkles size={15} aria-hidden="true" />
          <span>Share to social status</span>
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
              alt="9:16 share card for WhatsApp Status and Instagram Story"
              className="story-thumb-img"
            />
          ) : (
            <div className="story-thumb-placeholder">Card preview</div>
          )}
        </div>

        <div className="social-grid">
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
            onClick={() => handleShareStoryImage('facebook')}
            disabled={cardBusy}
          >
            <Facebook size={18} />
            <span>Facebook Story</span>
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
  );
}
