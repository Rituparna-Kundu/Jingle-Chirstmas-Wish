import { formatShortDisplayUrl } from './shareLinks';

export const STORY_CARD_WIDTH = 1080;
export const STORY_CARD_HEIGHT = 1920;

export interface StoryCardOptions {
  treeImageSrc: string;
  treeSvgElement: SVGSVGElement | null;
  giftSvgElement: SVGSVGElement | null;
  giftImageSrc?: string | null;
  senderName: string;
  wish: string;
  shareUrl: string;
  includeWishOnCard: boolean;
}

export interface GeneratedStoryCard {
  blob: Blob;
  previewUrl: string;
  file: File;
  filename: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image for share card.'));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      if (lines.length < maxLines) lines.push('');
      continue;
    }

    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
        if (lines.length >= maxLines) {
          const last = lines[maxLines - 1];
          lines[maxLines - 1] = last.replace(/[.,;:!?]?\s*$/, '') + '…';
          return lines.slice(0, maxLines);
        }
      }
    }
    lines.push(current);
    if (lines.length >= maxLines) {
      if (paragraphs.indexOf(para) < paragraphs.length - 1) {
        lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:!?]?\s*$/, '') + '…';
      }
      return lines.slice(0, maxLines);
    }
  }

  return lines.slice(0, maxLines);
}

/**
 * Serializes an SVG element into a standalone image URL. Strips `<image>` elements
 * inside the clone when requested so the real JPG backdrop can be drawn natively
 * onto the Canvas without tainting or async rendering quirks.
 */
async function rasterizeSvgToImage(
  svgEl: SVGSVGElement,
  stripEmbeddedImages: boolean
): Promise<HTMLImageElement | null> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');

  const viewBox = clone.getAttribute('viewBox')?.split(/\s+/).map(Number);
  if (viewBox && viewBox.length === 4) {
    clone.setAttribute('width', String(viewBox[2] * 3));
    clone.setAttribute('height', String(viewBox[3] * 3));
  }

  if (stripEmbeddedImages) {
    clone.querySelectorAll('image').forEach((node) => node.remove());
  }

  const serialized = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    return await loadImage(url);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/**
 * Generates a crisp 1080×1920 (9:16) Story/Status PNG ready for Instagram Stories,
 * WhatsApp Status, and Facebook Posts/Stories.
 */
export async function generateStoryCard(
  options: StoryCardOptions
): Promise<GeneratedStoryCard> {
  if ('fonts' in document) {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => window.setTimeout(resolve, 600)),
    ]);
  }

  const canvas = document.createElement('canvas');
  canvas.width = STORY_CARD_WIDTH;
  canvas.height = STORY_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image generator on this device.');
  }

  // Warm candlelit espresso gradient backdrop
  const bg = ctx.createRadialGradient(
    STORY_CARD_WIDTH / 2,
    380,
    80,
    STORY_CARD_WIDTH / 2,
    960,
    1320
  );
  bg.addColorStop(0, '#322015');
  bg.addColorStop(0.55, '#19100b');
  bg.addColorStop(1, '#0d0806');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STORY_CARD_WIDTH, STORY_CARD_HEIGHT);

  // Delicate ambient gold bokeh / stars
  const motes = [
    [110, 140, 2.5, 0.45],
    [220, 92, 1.8, 0.3],
    [910, 130, 3.0, 0.4],
    [980, 230, 2.0, 0.28],
    [90, 620, 2.2, 0.25],
    [995, 780, 2.6, 0.32],
    [130, 1490, 2.0, 0.28],
    [955, 1620, 2.5, 0.35],
    [200, 1780, 1.8, 0.24],
    [880, 1810, 2.2, 0.3],
  ];
  for (const [mx, my, mr, mo] of motes) {
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(250, 224, 171, ${mo})`;
    ctx.fill();
  }

  // Top festive pill
  const pillText = 'CHRISTMAS WISH & TREE';
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  const pillW = ctx.measureText(pillText).width + 58;
  const pillX = (STORY_CARD_WIDTH - pillW) / 2;
  const pillY = 104;
  drawRoundedRect(ctx, pillX, pillY, pillW, 52, 26);
  ctx.fillStyle = 'rgba(230, 190, 120, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 190, 120, 0.36)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fae0ab';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, STORY_CARD_WIDTH / 2, pillY + 27);

  // Header title
  const cleanSender = options.senderName.trim() || 'Me';
  ctx.fillStyle = '#f7ede0';
  ctx.font = '700 62px "Fraunces", Georgia, serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`A tree from ${cleanSender}`, STORY_CARD_WIDTH / 2, 240);

  // Framed 3:4 photorealistic tree card
  const frameW = options.includeWishOnCard ? 756 : 840;
  const frameH = Math.round((frameW * 4) / 3); // exact 3:4
  const frameX = (STORY_CARD_WIDTH - frameW) / 2;
  const frameY = options.includeWishOnCard ? 286 : 330;
  const frameR = 42;

  // Soft outer frame shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 20;
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, frameR);
  ctx.fillStyle = '#1b130e';
  ctx.fill();
  ctx.restore();

  // Clip inside frame and paint photo + SVG ornaments + gift box
  ctx.save();
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, frameR);
  ctx.clip();

  try {
    const treePhoto = await loadImage(options.treeImageSrc);
    drawCoverImage(ctx, treePhoto, frameX, frameY, frameW, frameH);
  } catch {
    ctx.fillStyle = '#1d3224';
    ctx.fillRect(frameX, frameY, frameW, frameH);
  }

  if (options.treeSvgElement) {
    const overlayImg = await rasterizeSvgToImage(options.treeSvgElement, true);
    if (overlayImg) {
      ctx.drawImage(overlayImg, frameX, frameY, frameW, frameH);
    }
  }

  if (options.giftImageSrc) {
    try {
      const sprite = await loadImage(options.giftImageSrc);
      const giftW = frameW * 0.28;
      const giftH = (giftW * sprite.naturalHeight) / Math.max(1, sprite.naturalWidth);
      const giftX = frameX + (frameW - giftW) / 2;
      const giftY = frameY + frameH - giftH - frameH * 0.018;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 10;
      ctx.drawImage(sprite, giftX, giftY, giftW, giftH);
      ctx.restore();
    } catch {
      // Fallback safely if image fails to load
    }
  } else if (options.giftSvgElement) {
    const giftImg = await rasterizeSvgToImage(options.giftSvgElement, false);
    if (giftImg) {
      const giftW = frameW * 0.3;
      const giftH = (giftW * 112) / 130;
      const giftX = frameX + (frameW - giftW) / 2;
      const giftY = frameY + frameH - giftH - frameH * 0.015;
      ctx.drawImage(giftImg, giftX, giftY, giftW, giftH);
    }
  }

  ctx.restore();

  // Thin champagne-gold frame border
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, frameR);
  ctx.strokeStyle = 'rgba(230, 190, 120, 0.48)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Wish parchment card (when enabled)
  if (options.includeWishOnCard && options.wish.trim()) {
    const cardX = 110;
    const cardY = frameY + frameH + 48;
    const cardW = STORY_CARD_WIDTH - cardX * 2;
    const cardH = 310;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
    ctx.fillStyle = '#f9f0e2';
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
    ctx.strokeStyle = 'rgba(196, 152, 82, 0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#70151f';
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MERRY CHRISTMAS', STORY_CARD_WIDTH / 2, cardY + 54);

    ctx.fillStyle = '#2d1e16';
    ctx.font = '500 34px "Fraunces", Georgia, serif';
    const wrapped = wrapText(ctx, `"${options.wish.trim()}"`, cardW - 96, 4);
    const lineHeight = 46;
    const totalTextH = wrapped.length * lineHeight;
    let textY = cardY + 78 + (cardH - 104 - totalTextH) / 2 + 32;
    for (const line of wrapped) {
      ctx.fillText(line, STORY_CARD_WIDTH / 2, textY);
      textY += lineHeight;
    }
  } else {
    // Secret wish teaser when wish text is hidden on card
    ctx.fillStyle = '#fae0ab';
    ctx.font = '600 36px "Fraunces", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      'Open the gift to read the secret wish & photo ✨',
      STORY_CARD_WIDTH / 2,
      frameY + frameH + 110
    );
  }

  // Footer CTA + short link pill
  const footerY = 1715;
  ctx.fillStyle = '#e6be78';
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Tap the link to open the gift & make your own tree', STORY_CARD_WIDTH / 2, footerY);

  const linkLabel = formatShortDisplayUrl(options.shareUrl);
  ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
  const linkPillW = Math.min(920, Math.max(420, ctx.measureText(linkLabel).width + 80));
  const linkPillX = (STORY_CARD_WIDTH - linkPillW) / 2;
  const linkPillY = footerY + 34;

  drawRoundedRect(ctx, linkPillX, linkPillY, linkPillW, 74, 37);
  ctx.fillStyle = 'rgba(126, 25, 35, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 190, 120, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#fff6e8';
  ctx.textBaseline = 'middle';
  ctx.fillText(linkLabel, STORY_CARD_WIDTH / 2, linkPillY + 38);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not export share image.'))),
      'image/png'
    );
  });

  const safeSender = cleanSender.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20) || 'christmas';
  const filename = `${safeSender}-christmas-tree-story.png`;
  const file = new File([blob], filename, { type: 'image/png' });
  const previewUrl = URL.createObjectURL(blob);

  return { blob, previewUrl, file, filename };
}
