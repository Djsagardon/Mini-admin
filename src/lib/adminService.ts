import {
  Timestamp,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type QueryConstraint,
} from 'firebase/firestore';
import { getActiveFirebase } from './firebase';
import {
  ANDROID_CURRENT_VERSION,
  ANDROID_CURRENT_VERSION_CODE,
  ANDROID_PACKAGE_NAME,
} from './firebaseConfig';
import {
  toMillis,
  type AdPlacementConfigRecord,
  type AdminAuditLogRecord,
  type AdminBroadcastRecord,
  type AdminIdentity,
  type AppConfigRecord,
  type BcoinTransaction,
  type BcoinWallet,
  type CallSessionRecord,
  type DashboardCounts,
  type HealthCheckResult,
  type MatchRecord,
  type MatchRequestRecord,
  type ReportRecord,
  type UserProfile,
  type UserSessionRecord,
} from '../types/models';

export const DEFAULT_APP_CONFIG: AppConfigRecord = {
  maintenanceMode: false,
  maintenanceMessage: 'Mini Match is undergoing brief scheduled maintenance. Please check back soon.',
  minSupportedVersion: ANDROID_CURRENT_VERSION,
  minSupportedVersionCode: ANDROID_CURRENT_VERSION_CODE,
  latestVersion: ANDROID_CURRENT_VERSION,
  latestVersionCode: ANDROID_CURRENT_VERSION_CODE,
  updateNotificationEnabled: false,
  updateMessage: 'A new version of Mini Match is available with performance and stability improvements.',
  registrationEnabled: true,
  discoverEnabled: true,
  callsEnabled: true,
  chatEnabled: true,
  bcoinMatchRequestEnabled: false,
  bcoinMessageEnabled: false,
  bcoinCallsEnabled: false,
  welcomeBonusEnabled: true,
  welcomeBonusAmount: 10,
  matchRequestCost: 1,
  messageCost: 1,
  audioCallCostPerBlock: 3,
  videoCallCostPerBlock: 5,
  callBlockDurationSeconds: 300,
  announcementEnabled: false,
  announcementTitle: '',
  announcementBody: '',
  supportEmail: '',
  supportWebsiteUrl: '',
  supportHours: '',
  playStoreUrl: '',
};

export const DEFAULT_AD_CONFIG: AdPlacementConfigRecord = {
  appOpenEnabled: true,
  appOpenCooldownMinutes: 15,
  appOpenMaxPerSession: 4,
  appOpenMinGapAfterAnyAdSeconds: 60,
  appOpenMinBackgroundSeconds: 5,
  appOpenCacheMaxHours: 4,
  interstitialEnabled: true,
  interstitialCooldownSeconds: 120,
  interstitialMaxPerSession: 5,
  interstitialMinActionsBetweenAds: 2,
  interstitialMinGapAfterAnyAdSeconds: 60,
  interstitialMinGapAfterCallSeconds: 30,
  rewardedEnabled: true,
  rewardedBcoinAmount: 1,
  rewardedDailyCap: 5,
  bannerEnabled: false,
  testModeFlag: true,
  appIdDisplay: 'Official Google test ID (configured via build env)',
  appOpenUnitDisplay: 'ca-app-pub-3940256099942544/9257395921',
  interstitialUnitDisplay: 'ca-app-pub-3940256099942544/1033173712',
  rewardedUnitDisplay: 'ca-app-pub-3940256099942544/5224354917',
};

function str(raw: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = raw[k];
    if (typeof v === 'string' && v.trim().length > 0) return v.trim();
  }
  return '';
}

function num(raw: Record<string, unknown>, key: string, fallback = 0): number {
  const v = raw[key];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return fallback;
}

function bool(raw: Record<string, unknown>, key: string, fallback = false): boolean {
  const v = raw[key];
  return typeof v === 'boolean' ? v : fallback;
}

function strArr(raw: Record<string, unknown>, ...keys: string[]): string[] {
  for (const k of keys) {
    const v = raw[k];
    if (Array.isArray(v)) {
      return v.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    }
  }
  return [];
}

function mapUserDoc(snap: DocumentSnapshot<DocumentData>): UserProfile {
  const raw = (snap.data() || {}) as Record<string, unknown>;
  const photos = strArr(raw, 'profilePhotoUrls', 'photoUrls');
  const primaryPhoto = str(raw, 'primaryPhotoUrl', 'photoUrl') || photos[0] || '';
  return {
    userId: str(raw, 'userId', 'uid', 'id') || snap.id,
    memberId: str(raw, 'memberId', 'publicUserId', 'member_id', 'bondlyId'),
    publicUserId: str(raw, 'publicUserId', 'memberId'),
    displayName: str(raw, 'displayName', 'name', 'fullName', 'username'),
    email: str(raw, 'email') || undefined,
    dob: str(raw, 'dob', 'dateOfBirth'),
    age: num(raw, 'age', 0),
    bio: str(raw, 'bio', 'about', 'aboutMe'),
    gender: str(raw, 'gender', 'sex'),
    interests: strArr(raw, 'interests', 'hobbies'),
    city: str(raw, 'city'),
    state: str(raw, 'state'),
    maskedMobileNumber: str(raw, 'maskedMobileNumber', 'mobileNumber', 'phoneNumber', 'phone'),
    isMobileVerified: bool(raw, 'isMobileVerified'),
    mobileConfirmationStatus: str(raw, 'mobileConfirmationStatus') || (bool(raw, 'isMobileVerified') ? 'verified' : 'unconfirmed'),
    profilePhotoUrls: photos,
    primaryPhotoUrl: primaryPhoto,
    primaryPhotoIndex: num(raw, 'primaryPhotoIndex', 0),
    totalPhotoCount: Math.max(num(raw, 'totalPhotoCount', 0), photos.length),
    datingPreference: str(raw, 'datingPreference', 'lookingFor', 'preference') || 'Everyone',
    rulesAccepted: bool(raw, 'rulesAccepted'),
    profileCompleted: bool(raw, 'profileCompleted'),
    verificationStatus: str(raw, 'verificationStatus') || 'unverified',
    faceVerificationStatus: str(raw, 'faceVerificationStatus') || 'not_started',
    faceVerificationMethod: str(raw, 'faceVerificationMethod'),
    faceVerificationReason: str(raw, 'faceVerificationReason'),
    faceVerificationAttempts: num(raw, 'faceVerificationAttempts', 0),
    accountStatus: str(raw, 'accountStatus') || 'active',
    allowCallsFrom: str(raw, 'allowCallsFrom') || 'matches',
    showOnlineStatus: bool(raw, 'showOnlineStatus', true),
    isOnline: bool(raw, 'isOnline', false),
    isPremium: bool(raw, 'isPremium', false),
    userLevel: num(raw, 'userLevel', 1),
    activeDaysCount: num(raw, 'activeDaysCount', 1),
    lastActiveDate: str(raw, 'lastActiveDate'),
    role: str(raw, 'role') || 'user',
    welcomeNotificationSent: bool(raw, 'welcomeNotificationSent'),
    fcmTokens: strArr(raw, 'fcmTokens'),
    appVersion: str(raw, 'appVersion') || undefined,
    createdAt: raw.createdAt as UserProfile['createdAt'],
    updatedAt: raw.updatedAt as UserProfile['updatedAt'],
    lastActiveAt: raw.lastActiveAt as UserProfile['lastActiveAt'],
  };
}

function mapWalletDoc(snap: DocumentSnapshot<DocumentData>): BcoinWallet {
  const raw = (snap.data() || {}) as Record<string, unknown>;
  return {
    userId: str(raw, 'userId') || snap.id,
    balance: Math.max(0, Math.round(num(raw, 'balance', 0))),
    totalEarned: Math.max(0, Math.round(num(raw, 'totalEarned', 0))),
    totalSpent: Math.max(0, Math.round(num(raw, 'totalSpent', 0))),
    welcomeBonusClaimed: bool(raw, 'welcomeBonusClaimed'),
    lastTxId: str(raw, 'lastTxId'),
    createdAt: raw.createdAt as BcoinWallet['createdAt'],
    updatedAt: raw.updatedAt as BcoinWallet['updatedAt'],
  };
}

function mapTxDoc(snap: DocumentSnapshot<DocumentData>): BcoinTransaction {
  const raw = (snap.data() || {}) as Record<string, unknown>;
  const parentUserId = snap.ref.parent.parent?.id || '';
  return {
    id: str(raw, 'id') || snap.id,
    userId: str(raw, 'userId') || parentUserId,
    type: str(raw, 'type') || 'future_reward',
    amount: Math.max(0, Math.round(num(raw, 'amount', 0))),
    direction: str(raw, 'direction') || 'debit',
    reason: str(raw, 'reason'),
    balanceAfter: Math.max(0, Math.round(num(raw, 'balanceAfter', 0))),
    referenceId: str(raw, 'referenceId'),
    createdAt: raw.createdAt as BcoinTransaction['createdAt'],
  };
}

function mapReportDoc(snap: DocumentSnapshot<DocumentData>): ReportRecord {
  const raw = (snap.data() || {}) as Record<string, unknown>;
  return {
    id: str(raw, 'id', 'reportId') || snap.id,
    reporterUid: str(raw, 'reporterUid'),
    reportedUid: str(raw, 'reportedUid'),
    reportedName: str(raw, 'reportedName') || 'Unknown user',
    reportedPhotoUrl: str(raw, 'reportedPhotoUrl'),
    reportedPublicId: str(raw, 'reportedPublicId'),
    reason: str(raw, 'reason'),
    reasons: strArr(raw, 'reasons'),
    details: str(raw, 'details'),
    status: str(raw, 'status') || 'pending',
    adminNotes: str(raw, 'adminNotes'),
    createdAt: raw.createdAt as ReportRecord['createdAt'],
    updatedAt: raw.updatedAt as ReportRecord['updatedAt'],
  };
}

function mapCallDoc(snap: DocumentSnapshot<DocumentData>): CallSessionRecord {
  const raw = (snap.data() || {}) as Record<string, unknown>;
  const offer = raw.offer && typeof raw.offer === 'object' ? (raw.offer as Record<string, unknown>) : null;
  const answer = raw.answer && typeof raw.answer === 'object' ? (raw.answer as Record<string, unknown>) : null;
  return {
    callId: str(raw, 'callId') || snap.id,
    callerUid: str(raw, 'callerUid'),
    receiverUid: str(raw, 'receiverUid'),
    callerName: str(raw, 'callerName'),
    receiverName: str(raw, 'receiverName'),
    channelName: str(raw, 'channelName'),
    callType: str(raw, 'callType') || 'voice',
    status: str(raw, 'status') || 'ringing',
    hasOffer: Boolean(offer && typeof offer.sdp === 'string' && offer.sdp.length > 0),
    hasAnswer: Boolean(answer && typeof answer.sdp === 'string' && answer.sdp.length > 0),
    offerType: offer && typeof offer.type === 'string' ? offer.type : undefined,
    answerType: answer && typeof answer.type === 'string' ? answer.type : undefined,
    durationSeconds: Math.max(0, Math.round(num(raw, 'durationSeconds', 0))),
    callConnected: bool(raw, 'callConnected'),
    quotaConsumed: bool(raw, 'quotaConsumed'),
    quotaConsumedDateKey: str(raw, 'quotaConsumedDateKey'),
    callerMicEnabled: bool(raw, 'callerMicEnabled', true),
    callerCameraEnabled: bool(raw, 'callerCameraEnabled', true),
    receiverMicEnabled: bool(raw, 'receiverMicEnabled', true),
    receiverCameraEnabled: bool(raw, 'receiverCameraEnabled', true),
    createdAt: raw.createdAt as CallSessionRecord['createdAt'],
    acceptedAt: raw.acceptedAt as CallSessionRecord['acceptedAt'],
    connectedAt: raw.connectedAt as CallSessionRecord['connectedAt'],
    endedAt: raw.endedAt as CallSessionRecord['endedAt'],
  };
}

function mapMatchDoc(snap: DocumentSnapshot<DocumentData>): MatchRecord {
  const raw = (snap.data() || {}) as Record<string, unknown>;
  const unreadRaw = raw.unreadCounts && typeof raw.unreadCounts === 'object'
    ? (raw.unreadCounts as Record<string, unknown>)
    : {};
  const unreadCounts: Record<string, number> = {};
  for (const [k, v] of Object.entries(unreadRaw)) {
    unreadCounts[k] = typeof v === 'number' && Number.isFinite(v) ? v : 0;
  }
  return {
    id: str(raw, 'id') || snap.id,
    user1Id: str(raw, 'user1Id'),
    user2Id: str(raw, 'user2Id'),
    user1Name: str(raw, 'user1Name'),
    user2Name: str(raw, 'user2Name'),
    user1Photo: str(raw, 'user1Photo'),
    user2Photo: str(raw, 'user2Photo'),
    user1MemberId: str(raw, 'user1MemberId'),
    user2MemberId: str(raw, 'user2MemberId'),
    users: strArr(raw, 'users'),
    // Intentionally omit private lastMessage text to preserve user privacy
    lastMessageSenderId: str(raw, 'lastMessageSenderId'),
    lastMessageTimestamp: raw.lastMessageTimestamp as MatchRecord['lastMessageTimestamp'],
    unreadCounts,
    createdAt: raw.createdAt as MatchRecord['createdAt'],
  };
}

function mapMatchRequestDoc(snap: DocumentSnapshot<DocumentData>): MatchRequestRecord {
  const raw = (snap.data() || {}) as Record<string, unknown>;
  return {
    id: str(raw, 'id') || snap.id,
    senderId: str(raw, 'senderId'),
    receiverId: str(raw, 'receiverId'),
    senderName: str(raw, 'senderName'),
    senderPhotoUrl: str(raw, 'senderPhotoUrl'),
    senderAge: num(raw, 'senderAge', 0),
    senderCity: str(raw, 'senderCity'),
    status: str(raw, 'status') || 'pending',
    createdAt: raw.createdAt as MatchRequestRecord['createdAt'],
    updatedAt: raw.updatedAt as MatchRequestRecord['updatedAt'],
  };
}

function mapAuditDoc(snap: DocumentSnapshot<DocumentData>): AdminAuditLogRecord {
  const raw = (snap.data() || {}) as Record<string, unknown>;
  return {
    logId: str(raw, 'logId') || snap.id,
    adminUid: str(raw, 'adminUid'),
    adminEmail: str(raw, 'adminEmail'),
    action: str(raw, 'action'),
    targetUserId: str(raw, 'targetUserId'),
    details: str(raw, 'details'),
    createdAt: raw.createdAt as AdminAuditLogRecord['createdAt'],
  };
}

function mapBroadcastDoc(snap: DocumentSnapshot<DocumentData>): AdminBroadcastRecord {
  const raw = (snap.data() || {}) as Record<string, unknown>;
  return {
    broadcastId: str(raw, 'broadcastId') || snap.id,
    adminUid: str(raw, 'adminUid'),
    adminName: str(raw, 'adminName') || 'Mini Match Official',
    title: str(raw, 'title'),
    message: str(raw, 'message'),
    targetAudience: (str(raw, 'targetAudience') as AdminBroadcastRecord['targetAudience']) || 'all',
    targetUserIds: strArr(raw, 'targetUserIds'),
    status: str(raw, 'status') || 'published',
    recipientCount: num(raw, 'recipientCount', 0),
    pushSuccessCount: num(raw, 'pushSuccessCount', 0),
    createdAt: raw.createdAt as AdminBroadcastRecord['createdAt'],
    sentAt: raw.sentAt as AdminBroadcastRecord['sentAt'],
  };
}

export async function recordAuditLog(
  admin: AdminIdentity,
  action: string,
  targetUserId: string,
  details: string
): Promise<void> {
  const { db } = getActiveFirebase();
  const ref = doc(collection(db, 'admin_audit_logs'));
  await setDoc(ref, {
    logId: ref.id,
    adminUid: admin.uid,
    adminEmail: admin.email.slice(0, 160),
    action: action.slice(0, 120),
    targetUserId: targetUserId.slice(0, 160),
    details: details.slice(0, 4000),
    createdAt: serverTimestamp(),
  });
}

async function safeCount(q: ReturnType<typeof query> | ReturnType<typeof collection>): Promise<number> {
  try {
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch {
    return 0;
  }
}

export async function fetchDashboardCounts(): Promise<DashboardCounts> {
  const { db } = getActiveFirebase();
  const now = Date.now();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const weekAgo = Timestamp.fromMillis(now - 7 * 86_400_000);
  const monthAgo = Timestamp.fromMillis(now - 30 * 86_400_000);
  const todayTs = Timestamp.fromDate(startOfDay);

  const usersCol = collection(db, 'users');
  const matchReqCol = collection(db, 'match_requests');
  const callsCol = collection(db, 'calls');
  const reportsCol = collection(db, 'reports');
  const walletsCol = collection(db, 'bcoin_wallets');

  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    bannedUsers,
    completedProfiles,
    maleCount,
    femaleCount,
    totalMatches,
    totalMatchRequests,
    pendingMatchRequests,
    acceptedMatchRequests,
    rejectedMatchRequests,
    totalCalls,
    audioCalls,
    videoCalls,
    activeCalls,
    endedCalls,
    failedCalls,
    missedCalls,
    pendingReports,
    totalReports,
    totalBlocks,
    totalWallets,
    newToday,
    newThisWeek,
    newThisMonth,
    onlineSnap,
    walletsSnap,
    msgCountTry,
  ] = await Promise.all([
    safeCount(usersCol),
    safeCount(query(usersCol, where('accountStatus', '==', 'active'))),
    safeCount(query(usersCol, where('accountStatus', '==', 'suspended'))),
    safeCount(query(usersCol, where('accountStatus', '==', 'banned'))),
    safeCount(query(usersCol, where('profileCompleted', '==', true))),
    safeCount(query(usersCol, where('gender', 'in', ['Man', 'Male', 'Men']))),
    safeCount(query(usersCol, where('gender', 'in', ['Woman', 'Female', 'Women']))),
    safeCount(collection(db, 'matches')),
    safeCount(matchReqCol),
    safeCount(query(matchReqCol, where('status', '==', 'pending'))),
    safeCount(query(matchReqCol, where('status', '==', 'accepted'))),
    safeCount(query(matchReqCol, where('status', '==', 'rejected'))),
    safeCount(callsCol),
    safeCount(query(callsCol, where('callType', '==', 'voice'))),
    safeCount(query(callsCol, where('callType', '==', 'video'))),
    safeCount(query(callsCol, where('status', 'in', ['ringing', 'active', 'accepted']))),
    safeCount(query(callsCol, where('status', '==', 'ended'))),
    safeCount(query(callsCol, where('status', 'in', ['failed', 'timeout']))),
    safeCount(query(callsCol, where('status', 'in', ['missed', 'rejected', 'busy']))),
    safeCount(query(reportsCol, where('status', '==', 'pending'))),
    safeCount(reportsCol),
    safeCount(collection(db, 'blocks')),
    safeCount(walletsCol),
    safeCount(query(usersCol, where('createdAt', '>=', todayTs))),
    safeCount(query(usersCol, where('createdAt', '>=', weekAgo))),
    safeCount(query(usersCol, where('createdAt', '>=', monthAgo))),
    getDocs(query(usersCol, where('isOnline', '==', true), limit(250))).catch(() => null),
    getDocs(query(walletsCol, limit(500))).catch(() => null),
    getCountFromServer(collectionGroup(db, 'messages'))
      .then((s) => s.data().count)
      .catch(() => null),
  ]);

  let onlineNow = 0;
  if (onlineSnap) {
    for (const d of onlineSnap.docs) {
      const lastActive = toMillis((d.data().lastActiveAt as UserProfile['lastActiveAt']) || null);
      if (lastActive === null || now - lastActive < 120_000) {
        onlineNow += 1;
      }
    }
  }

  let sampledBcoinCirculation: number | null = null;
  let sampledBcoinEarned: number | null = null;
  let sampledBcoinSpent: number | null = null;
  let walletsSampled = 0;

  if (walletsSnap) {
    walletsSampled = walletsSnap.size;
    sampledBcoinCirculation = 0;
    sampledBcoinEarned = 0;
    sampledBcoinSpent = 0;
    for (const d of walletsSnap.docs) {
      const w = mapWalletDoc(d);
      sampledBcoinCirculation += w.balance;
      sampledBcoinEarned += w.totalEarned;
      sampledBcoinSpent += w.totalSpent;
    }
  }

  return {
    totalUsers,
    activeUsers,
    suspendedUsers,
    bannedUsers,
    completedProfiles,
    maleCount,
    femaleCount,
    totalMatches,
    totalMatchRequests,
    pendingMatchRequests,
    acceptedMatchRequests,
    rejectedMatchRequests,
    totalCalls,
    audioCalls,
    videoCalls,
    activeCalls,
    endedCalls,
    failedCalls,
    missedCalls,
    pendingReports,
    totalReports,
    totalBlocks,
    totalWallets,
    newToday,
    newThisWeek,
    newThisMonth,
    onlineNow,
    totalMessagesEstimate: msgCountTry,
    sampledMessageCount: msgCountTry ?? 0,
    sampledBcoinCirculation,
    sampledBcoinEarned,
    sampledBcoinSpent,
    walletsSampled,
    isPartialSample: totalWallets > walletsSampled,
    fetchedAt: now,
  };
}

export async function fetchRecentUsersForCharts(maxDocs = 300): Promise<UserProfile[]> {
  const { db } = getActiveFirebase();
  const snap = await getDocs(
    query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(maxDocs))
  );
  return snap.docs.map(mapUserDoc);
}

export async function fetchRecentUserSessions(maxDocs = 300): Promise<UserSessionRecord[]> {
  const { db } = getActiveFirebase();
  try {
    const snap = await getDocs(
      query(collection(db, 'user_sessions'), orderBy('startedAt', 'desc'), limit(maxDocs))
    );
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        sessionId: str(raw, 'sessionId') || d.id,
        userId: str(raw, 'userId'),
        userGender: str(raw, 'userGender'),
        startedAt: raw.startedAt as UserSessionRecord['startedAt'],
        endedAt: raw.endedAt as UserSessionRecord['endedAt'],
        durationSeconds: Math.max(0, num(raw, 'durationSeconds', 0)),
        dateString: str(raw, 'dateString'),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchUsersPage(opts: {
  pageSize?: number;
  lastDocId?: string | null;
  statusFilter?: string;
}): Promise<{ users: UserProfile[]; lastDocId: string | null; hasMore: boolean }> {
  const { db } = getActiveFirebase();
  const safeLimit = Math.min(Math.max(opts.pageSize ?? 25, 10), 100);
  const constraints: QueryConstraint[] = [];

  if (opts.statusFilter && opts.statusFilter !== 'all') {
    constraints.push(where('accountStatus', '==', opts.statusFilter));
  }
  constraints.push(orderBy(documentId()));
  if (opts.lastDocId) {
    constraints.push(startAfter(opts.lastDocId));
  }
  constraints.push(limit(safeLimit + 1));

  const snap = await getDocs(query(collection(db, 'users'), ...constraints));
  const hasMore = snap.docs.length > safeLimit;
  const pageDocs = hasMore ? snap.docs.slice(0, safeLimit) : snap.docs;
  return {
    users: pageDocs.map(mapUserDoc),
    lastDocId: pageDocs[pageDocs.length - 1]?.id ?? null,
    hasMore,
  };
}

export async function searchUsers(rawQuery: string): Promise<UserProfile[]> {
  const { db } = getActiveFirebase();
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const found = new Map<string, UserProfile>();
  const usersCol = collection(db, 'users');

  // 1. Direct UID lookup
  const directSnap = await getDoc(doc(usersCol, trimmed)).catch(() => null);
  if (directSnap?.exists()) {
    found.set(directSnap.id, mapUserDoc(directSnap));
  }

  // 2. Member ID / Public ID exact lookup (uppercased for BDXXXXXX format)
  const upper = trimmed.toUpperCase();
  const [byMemberId, byPublicId, byEmail] = await Promise.all([
    getDocs(query(usersCol, where('memberId', '==', upper), limit(10))).catch(() => null),
    getDocs(query(usersCol, where('publicUserId', '==', upper), limit(10))).catch(() => null),
    trimmed.includes('@')
      ? getDocs(query(usersCol, where('email', '==', trimmed.toLowerCase()), limit(10))).catch(() => null)
      : Promise.resolve(null),
  ]);

  for (const snap of [byMemberId, byPublicId, byEmail]) {
    if (!snap) continue;
    for (const d of snap.docs) {
      found.set(d.id, mapUserDoc(d));
    }
  }

  // 3. Fallback member_ids registry lookup
  if (found.size === 0 && /^BD[0-9]{4,10}$/i.test(upper)) {
    const resSnap = await getDoc(doc(db, 'member_ids', upper)).catch(() => null);
    if (resSnap?.exists()) {
      const uid = String(resSnap.data().userId || '');
      if (uid) {
        const uSnap = await getDoc(doc(usersCol, uid)).catch(() => null);
        if (uSnap?.exists()) found.set(uSnap.id, mapUserDoc(uSnap));
      }
    }
  }

  // 4. Recent scan for partial name or masked mobile search (bounded to 150 docs to protect Spark reads)
  if (found.size === 0) {
    const lower = trimmed.toLowerCase();
    const scanSnap = await getDocs(query(usersCol, orderBy('createdAt', 'desc'), limit(150))).catch(() => null);
    if (scanSnap) {
      for (const d of scanSnap.docs) {
        const u = mapUserDoc(d);
        if (
          u.displayName.toLowerCase().includes(lower) ||
          u.memberId.toLowerCase().includes(lower) ||
          u.maskedMobileNumber.toLowerCase().includes(lower) ||
          (u.email && u.email.toLowerCase().includes(lower))
        ) {
          found.set(u.userId, u);
        }
      }
    }
  }

  return Array.from(found.values());
}

export async function updateUserAccountStatus(
  admin: AdminIdentity,
  user: UserProfile,
  newStatus: 'active' | 'suspended' | 'banned',
  reason: string
): Promise<void> {
  const { db } = getActiveFirebase();
  const prevStatus = user.accountStatus || 'active';
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', user.userId), {
    accountStatus: newStatus,
    updatedAt: serverTimestamp(),
  });
  batch.set(
    doc(db, 'public_profiles', user.userId),
    { userId: user.userId, accountStatus: newStatus, updatedAt: serverTimestamp() },
    { merge: true }
  );
  await batch.commit();

  const actionMap = {
    active: 'REACTIVATE_USER',
    suspended: 'SUSPEND_USER',
    banned: 'BAN_USER',
  };
  await recordAuditLog(
    admin,
    actionMap[newStatus],
    user.userId,
    `Member ${user.memberId || user.userId}: status "${prevStatus}" -> "${newStatus}". Reason: ${reason}`
  );
}

export async function updateUserVerificationStatus(
  admin: AdminIdentity,
  user: UserProfile,
  verificationStatus: 'verified' | 'unverified',
  faceVerificationStatus: 'verified' | 'failed_retryable' | 'manual_review_requested',
  reason: string
): Promise<void> {
  const { db } = getActiveFirebase();
  const prev = `${user.verificationStatus}/${user.faceVerificationStatus}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', user.userId), {
    verificationStatus,
    faceVerificationStatus,
    faceVerificationReason: reason.slice(0, 300),
    faceVerificationUpdatedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(
    doc(db, 'public_profiles', user.userId),
    {
      userId: user.userId,
      verificationStatus,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  await batch.commit();

  await recordAuditLog(
    admin,
    verificationStatus === 'verified' ? 'APPROVE_FACE_VERIFICATION' : 'REJECT_FACE_VERIFICATION',
    user.userId,
    `Member ${user.memberId || user.userId}: "${prev}" -> "${verificationStatus}/${faceVerificationStatus}". Reason: ${reason}`
  );
}

/**
 * Deletes a user's Firestore profile & public projections.
 * Note: Deleting the Firebase Authentication account itself requires Firebase Admin SDK
 * on a trusted server (not available on Spark client-only hosting).
 */
export async function deleteUserProfileDocuments(
  admin: AdminIdentity,
  user: UserProfile,
  reason: string
): Promise<void> {
  const { db } = getActiveFirebase();
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', user.userId));
  batch.delete(doc(db, 'public_profiles', user.userId));
  if (user.memberId) {
    batch.delete(doc(db, 'public_user_index', user.memberId));
    batch.delete(doc(db, 'member_ids', user.memberId));
  }
  await batch.commit();

  await recordAuditLog(
    admin,
    'DELETE_USER_FIRESTORE',
    user.userId,
    `Deleted Firestore profile & public projections for ${user.memberId || user.userId} (${user.displayName}). Note: Firebase Auth account deletion requires trusted backend/Console. Reason: ${reason}`
  );
}

export async function fetchUserWalletAndTransactions(
  userId: string,
  txLimit = 100
): Promise<{ wallet: BcoinWallet | null; transactions: BcoinTransaction[] }> {
  const { db } = getActiveFirebase();
  const [wSnap, tSnap] = await Promise.all([
    getDoc(doc(db, 'bcoin_wallets', userId)),
    getDocs(
      query(
        collection(db, 'bcoin_wallets', userId, 'transactions'),
        orderBy('createdAt', 'desc'),
        limit(txLimit)
      )
    ).catch(() => null),
  ]);

  return {
    wallet: wSnap.exists() ? mapWalletDoc(wSnap) : null,
    transactions: tSnap ? tSnap.docs.map(mapTxDoc) : [],
  };
}

export async function fetchAllWalletsSample(maxDocs = 100): Promise<BcoinWallet[]> {
  const { db } = getActiveFirebase();
  const snap = await getDocs(
    query(collection(db, 'bcoin_wallets'), orderBy('updatedAt', 'desc'), limit(maxDocs))
  ).catch(() => getDocs(query(collection(db, 'bcoin_wallets'), limit(maxDocs))));
  return snap.docs.map(mapWalletDoc);
}

export async function fetchRecentBcoinTransactions(maxDocs = 150): Promise<BcoinTransaction[]> {
  const { db } = getActiveFirebase();
  const snap = await getDocs(
    query(collectionGroup(db, 'transactions'), orderBy('createdAt', 'desc'), limit(maxDocs))
  );
  return snap.docs.map(mapTxDoc);
}

/**
 * Atomic, idempotent, schema-compliant manual Bcoin adjustment.
 * Uses type='future_reward' so writes pass existing firestore.rules strictly
 * without requiring rule changes or Blaze Cloud Functions.
 */
export async function adjustUserBcoinAtomic(opts: {
  admin: AdminIdentity;
  targetUserId: string;
  targetMemberId?: string;
  direction: 'credit' | 'debit';
  amount: number;
  reason: string;
  idempotencyKey: string;
}): Promise<{ newBalance: number; txId: string }> {
  const { db } = getActiveFirebase();
  const cleanAmount = Math.round(opts.amount);
  if (!Number.isInteger(cleanAmount) || cleanAmount < 1 || cleanAmount > 1000) {
    throw new Error('Adjustment amount must be an integer between 1 and 1,000 Bcoin per transaction (current firestore.rules limit).');
  }
  const cleanReason = opts.reason.trim();
  if (cleanReason.length < 3) {
    throw new Error('A clear administrative reason (at least 3 characters) is required.');
  }

  const prefix = opts.direction === 'credit' ? 'admin_cr' : 'admin_db';
  const safeKey = opts.idempotencyKey.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  if (!safeKey) throw new Error('Invalid idempotency key.');
  const txId = `${prefix}_${safeKey}`;

  const walletRef = doc(db, 'bcoin_wallets', opts.targetUserId);
  const txRef = doc(db, 'bcoin_wallets', opts.targetUserId, 'transactions', txId);

  const formattedReason =
    `${opts.direction === 'credit' ? 'Admin credit' : 'Admin debit'}: ${cleanReason}`.slice(0, 180);

  let prevBalance = 0;
  let newBalance = 0;

  await runTransaction(db, async (trx) => {
    const existingTx = await trx.get(txRef);
    if (existingTx.exists()) {
      throw new Error('Duplicate adjustment blocked: this transaction ID has already been processed.');
    }

    const walletSnap = await trx.get(walletRef);
    if (!walletSnap.exists()) {
      if (opts.direction === 'debit') {
        throw new Error('Cannot debit a user whose Bcoin wallet has not been initialized yet.');
      }
      prevBalance = 0;
      newBalance = cleanAmount;
      trx.set(walletRef, {
        userId: opts.targetUserId,
        balance: newBalance,
        totalEarned: cleanAmount,
        totalSpent: 0,
        welcomeBonusClaimed: false,
        lastTxId: txId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const w = mapWalletDoc(walletSnap);
      prevBalance = w.balance;
      if (opts.direction === 'debit' && w.balance < cleanAmount) {
        throw new Error(`Insufficient balance: user has ${w.balance} Bcoin, cannot debit ${cleanAmount} Bcoin.`);
      }
      const nextEarned = opts.direction === 'credit' ? w.totalEarned + cleanAmount : w.totalEarned;
      const nextSpent = opts.direction === 'debit' ? w.totalSpent + cleanAmount : w.totalSpent;
      newBalance = nextEarned - nextSpent;
      trx.update(walletRef, {
        balance: newBalance,
        totalEarned: nextEarned,
        totalSpent: nextSpent,
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
    }

    trx.set(txRef, {
      id: txId,
      userId: opts.targetUserId,
      type: 'future_reward',
      amount: cleanAmount,
      direction: opts.direction,
      reason: formattedReason,
      balanceAfter: newBalance,
      referenceId: safeKey,
      createdAt: serverTimestamp(),
    });
  });

  await recordAuditLog(
    opts.admin,
    opts.direction === 'credit' ? 'BCOIN_MANUAL_CREDIT' : 'BCOIN_MANUAL_DEBIT',
    opts.targetUserId,
    `${opts.targetMemberId || opts.targetUserId} | tx=${txId} | ${opts.direction === 'credit' ? '+' : '-'}${cleanAmount} Bcoin | balance ${prevBalance} -> ${newBalance} | Reason: ${cleanReason}`
  );

  return { newBalance, txId };
}

export async function fetchReports(maxDocs = 100): Promise<ReportRecord[]> {
  const { db } = getActiveFirebase();
  const snap = await getDocs(
    query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(maxDocs))
  );
  return snap.docs.map(mapReportDoc);
}

export async function fetchFaceVerificationQueue(maxDocs = 50): Promise<UserProfile[]> {
  const { db } = getActiveFirebase();
  const snap = await getDocs(
    query(
      collection(db, 'users'),
      where('faceVerificationStatus', '==', 'manual_review_requested'),
      limit(maxDocs)
    )
  ).catch(() => null);
  return snap ? snap.docs.map(mapUserDoc) : [];
}

export async function updateReportDecision(
  admin: AdminIdentity,
  report: ReportRecord,
  newStatus: 'under_review' | 'resolved' | 'dismissed',
  adminNotes: string
): Promise<void> {
  const { db } = getActiveFirebase();
  await updateDoc(doc(db, 'reports', report.id), {
    status: newStatus,
    adminNotes: adminNotes.slice(0, 1000),
    updatedAt: serverTimestamp(),
  });
  await recordAuditLog(
    admin,
    `REPORT_${newStatus.toUpperCase()}`,
    report.reportedUid,
    `Report ${report.id} status "${report.status}" -> "${newStatus}". Reason: ${report.reason}. Notes: ${adminNotes}`
  );
}

export async function fetchMatches(maxDocs = 100): Promise<MatchRecord[]> {
  const { db } = getActiveFirebase();
  const snap = await getDocs(
    query(collection(db, 'matches'), orderBy('createdAt', 'desc'), limit(maxDocs))
  ).catch(() => getDocs(query(collection(db, 'matches'), limit(maxDocs))));
  return snap.docs.map(mapMatchDoc);
}

export async function fetchMatchRequests(maxDocs = 100, statusFilter?: string): Promise<MatchRequestRecord[]> {
  const { db } = getActiveFirebase();
  const constraints: QueryConstraint[] = [];
  if (statusFilter && statusFilter !== 'all') {
    constraints.push(where('status', '==', statusFilter));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  constraints.push(limit(maxDocs));
  const snap = await getDocs(query(collection(db, 'match_requests'), ...constraints)).catch(() => {
    const fallback: QueryConstraint[] = [];
    if (statusFilter && statusFilter !== 'all') fallback.push(where('status', '==', statusFilter));
    fallback.push(limit(maxDocs));
    return getDocs(query(collection(db, 'match_requests'), ...fallback));
  });
  return snap.docs.map(mapMatchRequestDoc);
}

export async function fetchCalls(maxDocs = 100, statusFilter?: string): Promise<CallSessionRecord[]> {
  const { db } = getActiveFirebase();
  const constraints: QueryConstraint[] = [];
  if (statusFilter && statusFilter !== 'all') {
    constraints.push(where('status', '==', statusFilter));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  constraints.push(limit(maxDocs));
  const snap = await getDocs(query(collection(db, 'calls'), ...constraints)).catch(() => {
    const fallback: QueryConstraint[] = [];
    if (statusFilter && statusFilter !== 'all') fallback.push(where('status', '==', statusFilter));
    fallback.push(limit(maxDocs));
    return getDocs(query(collection(db, 'calls'), ...fallback));
  });
  return snap.docs.map(mapCallDoc);
}

export async function fetchCallIceCounts(callId: string): Promise<{ caller: number; receiver: number }> {
  const { db } = getActiveFirebase();
  const [caller, receiver] = await Promise.all([
    safeCount(collection(db, 'calls', callId, 'callerCandidates')),
    safeCount(collection(db, 'calls', callId, 'receiverCandidates')),
  ]);
  return { caller, receiver };
}

export async function fetchBroadcasts(maxDocs = 50): Promise<AdminBroadcastRecord[]> {
  const { db } = getActiveFirebase();
  const snap = await getDocs(
    query(collection(db, 'broadcasts'), orderBy('createdAt', 'desc'), limit(maxDocs))
  ).catch(() => getDocs(query(collection(db, 'broadcasts'), limit(maxDocs))));
  return snap.docs.map(mapBroadcastDoc);
}

export async function fetchFcmTokenStats(sampleSize = 200): Promise<{
  sampledUsers: number;
  usersWithTokens: number;
  usersWithoutTokens: number;
  totalTokens: number;
  potentialInvalidTokens: number;
}> {
  const { db } = getActiveFirebase();
  const snap = await getDocs(query(collection(db, 'users'), limit(sampleSize)));
  let usersWithTokens = 0;
  let totalTokens = 0;
  let potentialInvalidTokens = 0;

  for (const d of snap.docs) {
    const tokens = strArr(d.data() as Record<string, unknown>, 'fcmTokens');
    if (tokens.length > 0) {
      usersWithTokens += 1;
      totalTokens += tokens.length;
      for (const t of tokens) {
        if (t.length < 40 || /\s/.test(t)) potentialInvalidTokens += 1;
      }
    }
  }

  return {
    sampledUsers: snap.size,
    usersWithTokens,
    usersWithoutTokens: snap.size - usersWithTokens,
    totalTokens,
    potentialInvalidTokens,
  };
}

/**
 * Writes a broadcast record (status 'published') matching firestore.rules.
 * IMPORTANT: Does NOT claim FCM push delivery happened. When targetAudience is
 * 'single' or 'selected' and deliverInbox is true, it also writes to each target's
 * /users/{uid}/notifications inbox (max 25 users per client batch).
 */
export async function createBroadcastRecord(opts: {
  admin: AdminIdentity;
  title: string;
  message: string;
  targetAudience: 'all' | 'selected' | 'single';
  targetUserIds: string[];
  category: string;
  writeDirectInbox: boolean;
}): Promise<{ broadcastId: string; inboxWrittenCount: number }> {
  const { db } = getActiveFirebase();
  const ref = doc(collection(db, 'broadcasts'));
  const cleanTitle = opts.title.trim().slice(0, 160);
  const cleanMsg = opts.message.trim().slice(0, 4000);
  const cleanIds = Array.from(new Set(opts.targetUserIds.map((x) => x.trim()).filter(Boolean))).slice(0, 500);

  await setDoc(ref, {
    broadcastId: ref.id,
    adminUid: opts.admin.uid,
    adminName: 'Mini Match Official',
    title: cleanTitle,
    message: cleanMsg,
    targetAudience: opts.targetAudience,
    targetUserIds: opts.targetAudience === 'all' ? [] : cleanIds,
    status: 'published',
    recipientCount: opts.targetAudience === 'all' ? 0 : cleanIds.length,
    pushSuccessCount: 0,
    createdAt: serverTimestamp(),
  });

  let inboxWrittenCount = 0;
  if (opts.writeDirectInbox && opts.targetAudience !== 'all' && cleanIds.length > 0 && cleanIds.length <= 25) {
    const batch = writeBatch(db);
    for (const uid of cleanIds) {
      const notifRef = doc(collection(db, 'users', uid, 'notifications'));
      batch.set(notifRef, {
        id: notifRef.id,
        userId: uid,
        title: cleanTitle,
        message: cleanMsg.slice(0, 500),
        type: opts.category || 'admin_announcement',
        targetId: ref.id,
        senderName: 'Mini Match Official',
        senderPhotoUrl: '',
        read: false,
        delivered: false,
        deliveryStatus: 'saved',
        neverExpires: false,
        createdAt: serverTimestamp(),
      });
      inboxWrittenCount += 1;
    }
    await batch.commit().catch(() => {
      inboxWrittenCount = 0;
    });
  }

  await recordAuditLog(
    opts.admin,
    'CREATE_BROADCAST',
    opts.targetAudience === 'single' ? (cleanIds[0] || 'single') : opts.targetAudience,
    `Broadcast "${cleanTitle}" saved (status=published, pushSuccessCount=0 pending FCM backend). Direct inbox docs written: ${inboxWrittenCount}.`
  );

  return { broadcastId: ref.id, inboxWrittenCount };
}

export async function fetchAuditLogs(maxDocs = 150): Promise<AdminAuditLogRecord[]> {
  const { db } = getActiveFirebase();
  const snap = await getDocs(
    query(collection(db, 'admin_audit_logs'), orderBy('createdAt', 'desc'), limit(maxDocs))
  );
  return snap.docs.map(mapAuditDoc);
}

export async function fetchAppConfig(): Promise<{ exists: boolean; data: AppConfigRecord }> {
  const { db } = getActiveFirebase();
  const snap = await getDoc(doc(db, 'app_config', 'global'));
  if (!snap.exists()) return { exists: false, data: { ...DEFAULT_APP_CONFIG } };
  return {
    exists: true,
    data: { ...DEFAULT_APP_CONFIG, ...(snap.data() as Partial<AppConfigRecord>) },
  };
}

export async function saveAppConfig(admin: AdminIdentity, next: AppConfigRecord): Promise<void> {
  const { db } = getActiveFirebase();
  await setDoc(
    doc(db, 'app_config', 'global'),
    {
      ...next,
      updatedAt: serverTimestamp(),
      updatedBy: admin.email || admin.uid,
    },
    { merge: true }
  );
  await recordAuditLog(
    admin,
    'UPDATE_APP_CONFIG',
    'app_config/global',
    `maintenanceMode=${next.maintenanceMode}, registrationEnabled=${next.registrationEnabled}, minVersion=${next.minSupportedVersion}, latestVersion=${next.latestVersion}`
  );
}

export async function fetchAdConfig(): Promise<{ exists: boolean; data: AdPlacementConfigRecord }> {
  const { db } = getActiveFirebase();
  const snap = await getDoc(doc(db, 'ad_config', 'global'));
  if (!snap.exists()) return { exists: false, data: { ...DEFAULT_AD_CONFIG } };
  return {
    exists: true,
    data: { ...DEFAULT_AD_CONFIG, ...(snap.data() as Partial<AdPlacementConfigRecord>) },
  };
}

export async function saveAdConfig(admin: AdminIdentity, next: AdPlacementConfigRecord): Promise<void> {
  const { db } = getActiveFirebase();
  await setDoc(
    doc(db, 'ad_config', 'global'),
    {
      ...next,
      updatedAt: serverTimestamp(),
      updatedBy: admin.email || admin.uid,
    },
    { merge: true }
  );
  await recordAuditLog(
    admin,
    'UPDATE_AD_CONFIG',
    'ad_config/global',
    `appOpen=${next.appOpenEnabled}, interstitial=${next.interstitialEnabled}, rewarded=${next.rewardedEnabled} (${next.rewardedBcoinAmount} Bcoin)`
  );
}

export async function runLiveHealthChecks(admin: AdminIdentity): Promise<HealthCheckResult[]> {
  const { auth, db, config } = getActiveFirebase();
  const results: HealthCheckResult[] = [];
  const now = Date.now();

  // 1. Auth Check
  results.push({
    id: 'auth',
    service: 'Firebase Authentication',
    status: auth.currentUser ? 'healthy' : 'error',
    summary: auth.currentUser ? 'Authenticated' : 'Signed out',
    detail: auth.currentUser
      ? `Signed in as ${auth.currentUser.email || auth.currentUser.uid} · Role source: ${admin.source}`
      : 'No active Firebase Auth session.',
    checkedAt: now,
  });

  // 2. Firestore Read Check
  const fsStart = performance.now();
  try {
    const count = await getCountFromServer(collection(db, 'users')).then((s) => s.data().count);
    const ms = Math.round(performance.now() - fsStart);
    results.push({
      id: 'firestore',
      service: 'Cloud Firestore',
      status: 'healthy',
      summary: `Connected (${ms} ms)`,
      detail: `Successfully executed aggregate read on /users (${count.toLocaleString()} documents) in project ${config.projectId}.`,
      latencyMs: ms,
      checkedAt: Date.now(),
    });
  } catch (err) {
    const ms = Math.round(performance.now() - fsStart);
    results.push({
      id: 'firestore',
      service: 'Cloud Firestore',
      status: 'error',
      summary: 'Read check failed',
      detail: err instanceof Error ? err.message : 'Firestore denied or failed the read probe.',
      latencyMs: ms,
      checkedAt: Date.now(),
    });
  }

  // 3. Audit Log Access Check
  try {
    const logsCount = await getCountFromServer(collection(db, 'admin_audit_logs')).then((s) => s.data().count);
    results.push({
      id: 'audit',
      service: 'Admin Audit Trail',
      status: 'healthy',
      summary: `${logsCount.toLocaleString()} records`,
      detail: 'Append-only /admin_audit_logs collection is accessible to your verified admin session.',
      checkedAt: Date.now(),
    });
  } catch (err) {
    results.push({
      id: 'audit',
      service: 'Admin Audit Trail',
      status: 'error',
      summary: 'Inaccessible',
      detail: err instanceof Error ? err.message : 'Cannot read /admin_audit_logs.',
      checkedAt: Date.now(),
    });
  }

  // 4. Bcoin Wallet Access Check
  try {
    const wCount = await getCountFromServer(collection(db, 'bcoin_wallets')).then((s) => s.data().count);
    results.push({
      id: 'wallets',
      service: 'Bcoin Wallets',
      status: 'healthy',
      summary: `${wCount.toLocaleString()} wallets`,
      detail: 'Live reads on /bcoin_wallets succeeded under current rules.',
      checkedAt: Date.now(),
    });
  } catch (err) {
    results.push({
      id: 'wallets',
      service: 'Bcoin Wallets',
      status: 'warning',
      summary: 'Restricted / failed',
      detail: err instanceof Error ? err.message : 'Could not aggregate /bcoin_wallets.',
      checkedAt: Date.now(),
    });
  }

  // 5. Image Hosting / Storage Check (honest reflection of Android repo)
  results.push({
    id: 'storage',
    service: 'Media Hosting (ImgBB / Storage)',
    status: 'unavailable',
    summary: 'External ImgBB used by Android',
    detail: 'Repository audit confirmed the Android app uploads photos via ImgBB API rather than Firebase Storage. No storage.rules file exists in the repository.',
    checkedAt: Date.now(),
  });

  // 6. FCM Push Sender Check
  results.push({
    id: 'fcm',
    service: 'FCM Background Push Sender',
    status: 'warning',
    summary: 'Requires Cloud Functions (Blaze)',
    detail: 'The repository contains Cloud Functions (sendAdminBroadcast, onAdminBroadcastCreated) that require Firebase Blaze billing to deploy. On Spark free plan, broadcasts save to Firestore only without sending push notifications.',
    checkedAt: Date.now(),
  });

  // 7. Remote Config Check
  try {
    const cfgSnap = await getDoc(doc(db, 'app_config', 'global'));
    results.push({
      id: 'remote_config',
      service: 'Remote Config (app_config/global)',
      status: cfgSnap.exists() ? 'healthy' : 'warning',
      summary: cfgSnap.exists() ? 'Document present' : 'Not yet created',
      detail: cfgSnap.exists()
        ? `Stored in Firestore. Android APK ${ANDROID_CURRENT_VERSION} (${ANDROID_CURRENT_VERSION_CODE}, ${ANDROID_PACKAGE_NAME}) does not yet read app_config/global and needs a listener update.`
        : 'Create config in App Settings. Also note the current Android APK requires an update to listen to remote config keys.',
      checkedAt: Date.now(),
    });
  } catch (err) {
    results.push({
      id: 'remote_config',
      service: 'Remote Config (app_config/global)',
      status: 'error',
      summary: 'Denied by rules',
      detail: err instanceof Error ? err.message : 'Add /app_config rules from the recommended rules patch to enable remote settings.',
      checkedAt: Date.now(),
    });
  }

  // 8. Recent Call Failures Signal
  try {
    const failed = await getCountFromServer(
      query(collection(db, 'calls'), where('status', 'in', ['failed', 'timeout']))
    ).then((s) => s.data().count);
    results.push({
      id: 'call_failures',
      service: 'Call Signaling Failures',
      status: failed > 0 ? 'warning' : 'healthy',
      summary: `${failed} failed / timed-out`,
      detail: failed > 0
        ? 'Inspect Call Management for SDP/ICE signaling status on failed or timed-out sessions.'
        : 'No calls currently marked failed or timeout.',
      checkedAt: Date.now(),
    });
  } catch (err) {
    results.push({
      id: 'call_failures',
      service: 'Call Signaling Failures',
      status: 'unavailable',
      summary: 'Unable to count',
      detail: err instanceof Error ? err.message : 'Failed to query /calls.',
      checkedAt: Date.now(),
    });
  }

  return results;
}

export async function deleteReport(admin: AdminIdentity, report: ReportRecord, reason: string): Promise<void> {
  const { db } = getActiveFirebase();
  await deleteDoc(doc(db, 'reports', report.id));
  await recordAuditLog(
    admin,
    'DELETE_REPORT',
    report.reportedUid,
    `Deleted report ${report.id}. Reason: ${reason}`
  );
}
