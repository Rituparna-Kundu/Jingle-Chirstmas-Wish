export type TreeStyleId = 'classic-pine' | 'snowy-spruce' | 'nordic-minimal';

export type GiftBoxStyleId =
  | 'crimson-gold'
  | 'emerald-cream'
  | 'midnight-silver'
  | 'kraft-berry'
  | 'gingerbread-cream';

export type DecorationVariant =
  | 'velvet-bow'
  | 'bauble-burgundy'
  | 'bauble-champagne'
  | 'bauble-glass'
  | 'snowflake'
  | 'nutcracker'
  | 'rocking-horse'
  | 'pearl-garland'
  | 'light-warm'
  | 'star-gold'
  | 'star-silver'
  // Legacy variants kept so any previously saved links still render cleanly
  | 'bauble-red'
  | 'bauble-gold'
  | 'bauble-teal'
  | 'candy-cane'
  | 'ribbon-bow'
  | 'light-cool';

export interface DecorationItem {
  id: string;
  kind: DecorationVariant;
  /** Normalized horizontal position (0..1) relative to tree SVG viewBox width */
  x: number;
  /** Normalized vertical position (0..1) relative to tree SVG viewBox height */
  y: number;
}

export interface GiftTreeDraft {
  treeStyle: TreeStyleId;
  decorations: DecorationItem[];
  boxStyle: GiftBoxStyleId;
  senderName: string;
  wish: string;
  recipientUsername?: string | null;
  parentLinkCode?: string | null;
}

export interface GiftTreeRecord extends GiftTreeDraft {
  linkCode: string;
  photoPath: string | null;
  photoUrl: string | null;
  createdAt: string;
  expiresAt: string;
}

export type CreatorNotificationEventType = 'gift_opened' | 'tree_reply';

export interface CreatorNotification {
  id: number;
  eventType: CreatorNotificationEventType;
  giftLinkCode: string;
  replyLinkCode: string | null;
  actorName: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface ProcessedPhoto {
  blob: Blob;
  previewUrl: string;
  randomFilename: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export interface WishAccount {
  username: string;
  createdAt: string;
}

export interface ActiveInboxAuth {
  username: string;
  password: string;
}
