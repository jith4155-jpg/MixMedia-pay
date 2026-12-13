export type UserRole = 'admin' | 'creator' | 'viewer';
export type CreatorTier = 'Rising Star' | 'Verified' | 'Creator' | 'Official';
export type StorageProvider =
  | 'local-server'
  | 'firebase-storage'
  | 'cloudflare-r2'
  | 'aws-s3'
  | 'cloudinary'
  | 'custom-rest';

export type CreatorApplicationStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface CreatorApplicationDetails {
  fullName: string;
  stageName: string;
  category: string;
  language: string;
  phone: string;
  email: string;
  city: string;
  bio: string;
  socialLink: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  role: UserRole;
  tier: CreatorTier;
  isVerified: boolean;
  creatorStatus?: CreatorApplicationStatus;
  creatorIdCode?: string;
  creatorDetails?: CreatorApplicationDetails;
  email?: string;
  phone?: string;
  followers: string[];
  following: string[];
  savedVideos: string[];
  walletBalance: number;
  trophiesCount: number;
  subscriptionStatus: 'active' | 'expired' | 'none';
  subscriptionExpiry?: string;
  isSuspended?: boolean;
  categoryAffinity?: Record<string, number>;
  createdAt: string;
}

export interface VideoComment {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  text: string;
  createdAt: string;
}

export type PromotionStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface VideoPost {
  id: string;
  creatorId: string;
  title: string;
  caption: string;
  category: string;
  language: string;
  mediaUrl: string;
  thumbnailUrl: string;
  mediaType: 'video' | 'image';
  durationLabel?: string;
  seriesId?: string;
  seriesTitle?: string;
  likes: string[];
  shares: number;
  views: number;
  downloads: number;
  comments: VideoComment[];
  promotionStatus: PromotionStatus;
  promotionOrder?: number;
  promotedViews: number;
  promotedLikes: number;
  promotedShares: number;
  approvedAt?: string;
  createdAt: string;
}

export interface CreatorSeries {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  coverUrl: string;
  episodeCount: number;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  createdAt: string;
  read: boolean;
}

export interface AppNotification {
  id: string;
  userId: string;
  actorName: string;
  actorUsername: string;
  type: 'follow' | 'like' | 'comment' | 'promote' | 'system';
  message: string;
  createdAt: string;
  read: boolean;
}

export interface FeatureFlags {
  enableFollowSystem: boolean;
  enableLikes: boolean;
  enableComments: boolean;
  enableShares: boolean;
  enableDownloads: boolean;
  enableDirectMessages: boolean;
  enableVideoUploads: boolean;
  enablePromotions: boolean;
  enableSeries: boolean;
  enableCreatorWallet: boolean;
  enableVerifiedBadges: boolean;
  enableNotifications: boolean;
  requireLoginToPost: boolean;
  requireLoginToInteract: boolean;
  maintenanceMode: boolean;
}

export interface FirebaseConfigBox {
  enabled: boolean;
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
  databaseURL: string;
  useFirebaseAuth: boolean;
  useFirestoreSync: boolean;
  useFirebaseStorage: boolean;
}

export interface BackendStorageConfig {
  provider: StorageProvider;
  serverBaseUrl: string;
  uploadEndpoint: string;
  cdnBaseUrl: string;
  bucketName: string;
  region: string;
  apiKeyRef: string;
  maxFileSizeMb: number;
  allowedFormats: string[];
  enableApkBridge: boolean;
}

export interface LoginSystemConfig {
  allowEmailPassword: boolean;
  allowPhoneOtp: boolean;
  allowGoogleLogin: boolean;
  allowGalleryDirectLogin: boolean;
  allowGuestMode: boolean;
  autoApproveCreators: boolean;
  adminPasscode: string;
  googleClientId: string;
  googleAndroidClientId: string;
  androidPackageId: string;
  androidSha1: string;
}

export interface AppConfig {
  appName: string;
  tagline: string;
  maxPromotedFeedSlots?: number;
  features: FeatureFlags;
  categories: string[];
  languages: string[];
  firebase: FirebaseConfigBox;
  backendStorage: BackendStorageConfig;
  loginSystem: LoginSystemConfig;
}

export interface MixMedaDatabase {
  users: UserProfile[];
  videos: VideoPost[];
  series: CreatorSeries[];
  messages: DirectMessage[];
  notifications: AppNotification[];
  creatorSequenceCounter?: number;
  config: AppConfig;
}
