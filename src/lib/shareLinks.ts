export function formatShareMessage(senderName: string, shareUrl: string, includeWish?: string): string {
  const cleanName = senderName.trim() || 'A friend';
  const lines = [`🎄 ${cleanName} decorated a Christmas tree and left a gift for you!`];

  if (includeWish && includeWish.trim()) {
    const snippet = includeWish.trim().slice(0, 140);
    lines.push(`"${snippet}${includeWish.trim().length > 140 ? '…' : ''}"`);
  }

  lines.push(`Tap to open your gift: ${shareUrl}`);
  return lines.join('\n\n');
}

export function buildWhatsAppShareUrl(
  senderName: string,
  shareUrl: string,
  includeWish?: string
): string {
  const text = formatShareMessage(senderName, shareUrl, includeWish);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildFacebookShareUrl(senderName: string, shareUrl: string): string {
  const cleanName = senderName.trim() || 'A friend';
  const quote = `${cleanName} decorated a Christmas tree and left a wish for you!`;
  const params = new URLSearchParams({
    u: shareUrl,
    quote,
  });
  return `https://www.facebook.com/sharer/sharer.php?${params.toString()}`;
}

export function formatShortDisplayUrl(shareUrl: string): string {
  try {
    const url = new URL(shareUrl);
    const shortPath =
      url.pathname.length > 22 ? `${url.pathname.slice(0, 20)}…` : url.pathname;
    return `${url.host}${shortPath}`;
  } catch {
    return shareUrl.length > 36 ? `${shareUrl.slice(0, 34)}…` : shareUrl;
  }
}

export function canShareFiles(): boolean {
  if (typeof navigator === 'undefined' || !('share' in navigator) || !('canShare' in navigator)) {
    return false;
  }
  try {
    const probe = new File(['x'], 'probe.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}
