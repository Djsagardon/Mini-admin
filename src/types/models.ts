import type { Timestamp } from 'firebase/firestore';

export type AdminRole = 'super_admin' | 'admin' | 'moderator' | 'analyst';

export type NavSection =
  | 'overview'
  | 'users'
  | 'moderation'
  | 'bcoin'
  | 'matching'
  | 'chat'
  | 'calls'
  | 'ads'
  | 'notifications'
  | 'settings'
  | 'health'
  | 'reports'
  | 'audit'
  | 'access';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export interface AdminIdentity {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  emailVerified: boolean;
  role: AdminRole;
  source: 'custom_claim' | 'primary_email' | 'admins_collection';
}

export type FirestoreTimestampLike = Timestamp | { seconds: number; nanoseconds?: number } | Date | number | string | null | undefined;

export interface UserProfile {
  userId: string;
  memberId: string;
  publicUserId: string;
  displayName: string;
  email?: string;
  dob: string;
  age: number;
  bio: string;
  gender: string;
  interests: string[];
  city: string;
  state: string;
  maskedMobileNumber: string;
  isMobileVerified: boolean;
  mobileConfirmationStatus: string;
  profilePhotoUrls: string[];
  primaryPhotoUrl: string;
  primaryPhotoIndex: number;
  totalPhotoCount: number;
  datingPreference: string;
  rulesAccepted: boolean;
  profileCompleted: boolean;
  verificationStatus: string;
  faceVerificationStatus: string;
  faceVerificationMethod: string;
  faceVerificationReason: string;
  faceVerificationAttempts: number;
  accountStatus: 'active' | 'suspended' | 'banned' | string;
  allowCallsFrom: string;
  showOnlineStatus: boolean;
  isOnline: boolean;
  isPremium: boolean;
  userLevel: number;
  activeDaysCount: number;
  lastActiveDate: string;
  role: string;
  welcomeNotificationSent: boolean;
  fcmTokens: string[];
  appVersion?: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
  lastActiveAt?: FirestoreTimestampLike;
}

export interface BcoinWallet {
  userId: string;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  welcomeBonusClaimed: boolean;
  lastTxId: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export type BcoinTxType =
  | 'welcome_bonus'
  | 'match_request'
  | 'message_sent'
  | 'audio_call'
  | 'video_call'
  | 'future_reward';

export interface BcoinTransaction {
  id: string;
  userId: string;
  type: BcoinTxType | string;
  amount: number;
  direction: 'credit' | 'debit' | string;
  reason: string;
  balanceAfter: number;
  referenceId: string;
  createdAt?: FirestoreTimestampLike;
}

export interface MatchRecord {
  id: string;
  user1Id: string;
  user2Id: string;
  user1Name: string;
  user2Name: string;
  user1Photo: string;
  user2Photo: string;
  user1MemberId: string;
  user2MemberId: string;
  users: string[];
  lastMessageSenderId: string;
  lastMessageTimestamp?: FirestoreTimestampLike;
  unreadCounts: Record<string, number>;
  createdAt?: FirestoreTimestampLike;
}

export interface MatchRequestRecord {
  id: string;
  senderId: string;
  receiverId: string;
  senderName: string;
  senderPhotoUrl: string;
  senderAge: number;
  senderCity: string;
  status: 'pending' | 'accepted' | 'rejected' | string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface CallSessionRecord {
  callId: string;
  callerUid: string;
  receiverUid: string;
  callerName: string;
  receiverName: string;
  channelName: string;
  callType: 'voice' | 'video' | string;
  status: 'ringing' | 'active' | 'accepted' | 'rejected' | 'ended' | 'busy' | 'timeout' | 'missed' | 'failed' | string;
  hasOffer: boolean;
  hasAnswer: boolean;
  offerType?: string;
  answerType?: string;
  durationSeconds: number;
  callConnected: boolean;
  quotaConsumed: boolean;
  quotaConsumedDateKey: string;
  callerMicEnabled: boolean;
  callerCameraEnabled: boolean;
  receiverMicEnabled: boolean;
  receiverCameraEnabled: boolean;
  createdAt?: FirestoreTimestampLike;
  acceptedAt?: FirestoreTimestampLike;
  connectedAt?: FirestoreTimestampLike;
  endedAt?: FirestoreTimestampLike;
}

export interface ReportRecord {
  id: string;
  reporterUid: string;
  reportedUid: string;
  reportedName: string;
  reportedPhotoUrl: string;
  reportedPublicId: string;
  reason: string;
  reasons: string[];
  details: string;
  status: 'pending' | 'under_review' | 'resolved' | 'dismissed' | string;
  adminNotes: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface UserSessionRecord {
  sessionId: string;
  userId: string;
  userGender: string;
  startedAt?: FirestoreTimestampLike;
  endedAt?: FirestoreTimestampLike;
  durationSeconds: number;
  dateString: string;
}

export interface AdminAuditLogRecord {
  logId: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetUserId: string;
  details: string;
  createdAt?: FirestoreTimestampLike;
}

export interface AdminBroadcastRecord {
  broadcastId: string;
  adminUid: string;
  adminName: string;
  title: string;
  message: string;
  targetAudience: 'all' | 'selected' | 'single';
  targetUserIds: string[];
  status: 'draft' | 'published' | 'sending' | 'sent' | 'archived' | string;
  recipientCount: number;
  pushSuccessCount: number;
  createdAt?: FirestoreTimestampLike;
  sentAt?: FirestoreTimestampLike;
}

export interface AppConfigRecord {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  minSupportedVersion: string;
  minSupportedVersionCode: number;
  latestVersion: string;
  latestVersionCode: number;
  updateNotificationEnabled: boolean;
  updateMessage: string;
  registrationEnabled: boolean;
  discoverEnabled: boolean;
  callsEnabled: boolean;
  chatEnabled: boolean;
  bcoinMatchRequestEnabled: boolean;
  bcoinMessageEnabled: boolean;
  bcoinCallsEnabled: boolean;
  welcomeBonusEnabled: boolean;
  welcomeBonusAmount: number;
  matchRequestCost: number;
  messageCost: number;
  audioCallCostPerBlock: number;
  videoCallCostPerBlock: number;
  callBlockDurationSeconds: number;
  announcementEnabled: boolean;
  announcementTitle: string;
  announcementBody: string;
  supportEmail: string;
  supportWebsiteUrl: string;
  supportHours: string;
  playStoreUrl: string;
  updatedAt?: FirestoreTimestampLike;
  updatedBy?: string;
}

export interface AdPlacementConfigRecord {
  appOpenEnabled: boolean;
  appOpenCooldownMinutes: number;
  appOpenMaxPerSession: number;
  appOpenMinGapAfterAnyAdSeconds: number;
  appOpenMinBackgroundSeconds: number;
  appOpenCacheMaxHours: number;
  interstitialEnabled: boolean;
  interstitialCooldownSeconds: number;
  interstitialMaxPerSession: number;
  interstitialMinActionsBetweenAds: number;
  interstitialMinGapAfterAnyAdSeconds: number;
  interstitialMinGapAfterCallSeconds: number;
  rewardedEnabled: boolean;
  rewardedBcoinAmount: number;
  rewardedDailyCap: number;
  bannerEnabled: boolean;
  testModeFlag: boolean;
  appIdDisplay: string;
  appOpenUnitDisplay: string;
  interstitialUnitDisplay: string;
  rewardedUnitDisplay: string;
  updatedAt?: FirestoreTimestampLike;
  updatedBy?: string;
}

export interface DashboardCounts {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  bannedUsers: number;
  completedProfiles: number;
  maleCount: number;
  femaleCount: number;
  totalMatches: number;
  totalMatchRequests: number;
  pendingMatchRequests: number;
  acceptedMatchRequests: number;
  rejectedMatchRequests: number;
  totalCalls: number;
  audioCalls: number;
  videoCalls: number;
  activeCalls: number;
  endedCalls: number;
  failedCalls: number;
  missedCalls: number;
  pendingReports: number;
  totalReports: number;
  totalBlocks: number;
  totalWallets: number;
  newToday: number;
  newThisWeek: number;
  newThisMonth: number;
  onlineNow: number;
  totalMessagesEstimate: number | null;
  sampledMessageCount: number;
  sampledBcoinCirculation: number | null;
  sampledBcoinEarned: number | null;
  sampledBcoinSpent: number | null;
  walletsSampled: number;
  isPartialSample: boolean;
  fetchedAt: number;
}

export interface HealthCheckResult {
  id: string;
  service: string;
  status: 'healthy' | 'warning' | 'error' | 'unavailable';
  summary: string;
  detail: string;
  latencyMs?: number;
  checkedAt: number;
}

export function toMillis(ts: FirestoreTimestampLike): number | null {
  if (!ts) return null;
  if (typeof ts === 'number') return Number.isFinite(ts) ? ts : null;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (typeof ts === 'object') {
    if ('toMillis' in ts && typeof (ts as Timestamp).toMillis === 'function') {
      return (ts as Timestamp).toMillis();
    }
    if ('seconds' in ts && typeof ts.seconds === 'number') {
      return ts.seconds * 1000 + Math.floor((ts.nanoseconds ?? 0) / 1e6);
    }
  }
  return null;
}
