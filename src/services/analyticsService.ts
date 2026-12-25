import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  claimSignedInSession,
  claimTitleViewInSession,
  claimVisitTracking,
  getBrasiliaDateKey,
  isLikelyBotUserAgent,
  SiteAnalyticsDaily,
  SiteAnalyticsSummary,
  TitleViewCount,
} from '../utils/analytics';

const SUMMARY_COLLECTION = 'siteAnalytics';
const SUMMARY_DOC_ID = 'summary';
const DAILY_COLLECTION = 'siteAnalyticsDaily';
const TITLE_VIEWS_COLLECTION = 'titleViews';

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

function getSafeStorage(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function shouldSkipTracking(isAdmin: boolean): boolean {
  if (typeof window === 'undefined' || isAdmin) return true;
  if (typeof navigator !== 'undefined') {
    if (navigator.webdriver) return true;
    if (isLikelyBotUserAgent(navigator.userAgent || '')) return true;
  }
  return false;
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return 0;
}

function toSafeCount(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return Math.floor(val);
  }
  return 0;
}

export async function recordSiteVisitIfNeeded(
  isSignedIn: boolean,
  isAdmin: boolean
): Promise<void> {
  if (shouldSkipTracking(isAdmin)) return;

  const dateKey = getBrasiliaDateKey();
  const flags = claimVisitTracking(
    getSafeStorage('local'),
    getSafeStorage('session'),
    dateKey,
    isSignedIn
  );
  if (!flags.shouldRecordVisit) return;

  const summaryRef = doc(db, SUMMARY_COLLECTION, SUMMARY_DOC_ID);
  const dailyRef = doc(db, DAILY_COLLECTION, dateKey);

  try {
    await Promise.all([
      setDoc(
        summaryRef,
        {
          totalVisits: increment(1),
          uniqueVisitors: increment(flags.isNewUniqueVisitor ? 1 : 0),
          totalTitleViews: increment(0),
          signedInVisits: increment(flags.shouldRecordSignedIn ? 1 : 0),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
      setDoc(
        dailyRef,
        {
          date: dateKey,
          visits: increment(1),
          uniqueVisitors: increment(flags.isNewDailyUnique ? 1 : 0),
          titleViews: increment(0),
          signedInVisits: increment(flags.shouldRecordSignedIn ? 1 : 0),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
    ]);
  } catch {
    // Silent fail: analytics must never disrupt viewing or spam errors before rules are deployed
  }
}

export async function recordSignedInSessionIfNeeded(isAdmin: boolean): Promise<void> {
  if (shouldSkipTracking(isAdmin)) return;

  const dateKey = getBrasiliaDateKey();
  if (!claimSignedInSession(getSafeStorage('session'), dateKey)) return;

  try {
    await Promise.all([
      setDoc(
        doc(db, SUMMARY_COLLECTION, SUMMARY_DOC_ID),
        {
          totalVisits: increment(0),
          uniqueVisitors: increment(0),
          totalTitleViews: increment(0),
          signedInVisits: increment(1),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
      setDoc(
        doc(db, DAILY_COLLECTION, dateKey),
        {
          date: dateKey,
          visits: increment(0),
          uniqueVisitors: increment(0),
          titleViews: increment(0),
          signedInVisits: increment(1),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
    ]);
  } catch {
    // Silent fail
  }
}

export async function recordTitleViewIfNeeded(
  clipId: string,
  isAdmin: boolean
): Promise<void> {
  if (shouldSkipTracking(isAdmin)) return;
  const cleanId = clipId.trim();
  if (!SAFE_ID_PATTERN.test(cleanId)) return;

  const dateKey = getBrasiliaDateKey();
  if (!claimTitleViewInSession(getSafeStorage('session'), cleanId, dateKey)) return;

  try {
    await Promise.all([
      setDoc(
        doc(db, SUMMARY_COLLECTION, SUMMARY_DOC_ID),
        {
          totalVisits: increment(0),
          uniqueVisitors: increment(0),
          totalTitleViews: increment(1),
          signedInVisits: increment(0),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
      setDoc(
        doc(db, DAILY_COLLECTION, dateKey),
        {
          date: dateKey,
          visits: increment(0),
          uniqueVisitors: increment(0),
          titleViews: increment(1),
          signedInVisits: increment(0),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
      setDoc(
        doc(db, TITLE_VIEWS_COLLECTION, cleanId),
        {
          clipId: cleanId,
          views: increment(1),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
    ]);
  } catch {
    // Silent fail
  }
}

export interface AdminAnalyticsDashboardData {
  summary: SiteAnalyticsSummary;
  daily: SiteAnalyticsDaily[];
  topTitles: TitleViewCount[];
  permissionDenied: boolean;
}

const EMPTY_SUMMARY: SiteAnalyticsSummary = {
  totalVisits: 0,
  uniqueVisitors: 0,
  totalTitleViews: 0,
  signedInVisits: 0,
  updatedAtMs: 0,
};

export async function fetchAdminAnalyticsDashboard(
  daysLimit = 30,
  topTitlesLimit = 15
): Promise<AdminAnalyticsDashboardData> {
  try {
    const [summarySnap, dailySnap, topTitlesSnap] = await Promise.all([
      getDoc(doc(db, SUMMARY_COLLECTION, SUMMARY_DOC_ID)),
      getDocs(
        query(collection(db, DAILY_COLLECTION), orderBy('date', 'desc'), limit(daysLimit))
      ),
      getDocs(
        query(collection(db, TITLE_VIEWS_COLLECTION), orderBy('views', 'desc'), limit(topTitlesLimit))
      ),
    ]);

    const summaryData = summarySnap.exists() ? summarySnap.data() : null;
    const summary: SiteAnalyticsSummary = summaryData
      ? {
          totalVisits: toSafeCount(summaryData.totalVisits),
          uniqueVisitors: toSafeCount(summaryData.uniqueVisitors),
          totalTitleViews: toSafeCount(summaryData.totalTitleViews),
          signedInVisits: toSafeCount(summaryData.signedInVisits),
          updatedAtMs: timestampToMs(summaryData.updatedAt),
        }
      : EMPTY_SUMMARY;

    const daily: SiteAnalyticsDaily[] = dailySnap.docs.map((snap) => {
      const data = snap.data();
      return {
        date: typeof data.date === 'string' ? data.date : snap.id,
        visits: toSafeCount(data.visits),
        uniqueVisitors: toSafeCount(data.uniqueVisitors),
        titleViews: toSafeCount(data.titleViews),
        signedInVisits: toSafeCount(data.signedInVisits),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });

    const topTitles: TitleViewCount[] = topTitlesSnap.docs.map((snap) => {
      const data = snap.data();
      return {
        clipId: typeof data.clipId === 'string' ? data.clipId : snap.id,
        views: toSafeCount(data.views),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });

    return {
      summary,
      daily,
      topTitles,
      permissionDenied: false,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    const message = err instanceof Error ? err.message : '';
    const isPermission =
      code === 'permission-denied' || message.toLowerCase().includes('insufficient permissions');
    if (isPermission) {
      return {
        summary: EMPTY_SUMMARY,
        daily: [],
        topTitles: [],
        permissionDenied: true,
      };
    }
    throw err;
  }
}
