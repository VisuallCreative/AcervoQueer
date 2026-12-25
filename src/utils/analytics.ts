export const ANALYTICS_VISITOR_KEY = 'acervo_queer_visitor_seen_v1';
export const ANALYTICS_SESSION_VISIT_KEY = 'acervo_queer_session_visit_v1';
export const ANALYTICS_DAILY_UNIQUE_KEY = 'acervo_queer_daily_unique_v1';
export const ANALYTICS_SESSION_SIGNED_IN_KEY = 'acervo_queer_session_signed_in_v1';
export const ANALYTICS_SESSION_TITLES_KEY = 'acervo_queer_session_titles_v1';

export interface SiteAnalyticsSummary {
  totalVisits: number;
  uniqueVisitors: number;
  totalTitleViews: number;
  signedInVisits: number;
  updatedAtMs: number;
}

export interface SiteAnalyticsDaily {
  date: string;
  visits: number;
  uniqueVisitors: number;
  titleViews: number;
  signedInVisits: number;
  updatedAtMs: number;
}

export interface TitleViewCount {
  clipId: string;
  views: number;
  updatedAtMs: number;
}

export interface DailySeriesPoint {
  date: string;
  shortLabel: string;
  visits: number;
  uniqueVisitors: number;
  titleViews: number;
  signedInVisits: number;
}

export interface AnalyticsPeriodSummary {
  todayVisits: number;
  todayUnique: number;
  todayTitleViews: number;
  last7DaysVisits: number;
  last7DaysUnique: number;
  last30DaysVisits: number;
  last30DaysUnique: number;
}

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

const BOT_UA_PATTERN =
  /bot|crawler|spider|slurp|bingpreview|mediapartners-google|adsbot|lighthouse|headlesschrome|pagespeed|gtmetrix|uptime|pingdom|curl|wget|python-requests|facebookexternalhit|twitterbot|whatsapp|telegrambot|discordbot/i;

export function isLikelyBotUserAgent(userAgent: string): boolean {
  if (!userAgent || !userAgent.trim()) return false;
  return BOT_UA_PATTERN.test(userAgent);
}

export function getBrasiliaDateKey(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback below
  }
  const iso = date.toISOString();
  return iso.slice(0, 10);
}

export function formatShortBrDate(dateKey: string): string {
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateKey;
  return `${match[3]}/${match[2]}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateKey;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function claimVisitTracking(
  local: StorageLike | null,
  session: StorageLike | null,
  dateKey: string,
  isSignedIn: boolean
): {
  shouldRecordVisit: boolean;
  isNewUniqueVisitor: boolean;
  isNewDailyUnique: boolean;
  shouldRecordSignedIn: boolean;
} {
  try {
    if (session?.getItem(ANALYTICS_SESSION_VISIT_KEY) === dateKey) {
      return {
        shouldRecordVisit: false,
        isNewUniqueVisitor: false,
        isNewDailyUnique: false,
        shouldRecordSignedIn: false,
      };
    }

    const isNewUniqueVisitor = local?.getItem(ANALYTICS_VISITOR_KEY) !== '1';
    const isNewDailyUnique = local?.getItem(ANALYTICS_DAILY_UNIQUE_KEY) !== dateKey;
    const alreadyCountedSignedIn = session?.getItem(ANALYTICS_SESSION_SIGNED_IN_KEY) === dateKey;
    const shouldRecordSignedIn = isSignedIn && !alreadyCountedSignedIn;

    session?.setItem(ANALYTICS_SESSION_VISIT_KEY, dateKey);
    if (isNewUniqueVisitor) local?.setItem(ANALYTICS_VISITOR_KEY, '1');
    if (isNewDailyUnique) local?.setItem(ANALYTICS_DAILY_UNIQUE_KEY, dateKey);
    if (shouldRecordSignedIn) session?.setItem(ANALYTICS_SESSION_SIGNED_IN_KEY, dateKey);

    return {
      shouldRecordVisit: true,
      isNewUniqueVisitor,
      isNewDailyUnique,
      shouldRecordSignedIn,
    };
  } catch {
    return {
      shouldRecordVisit: false,
      isNewUniqueVisitor: false,
      isNewDailyUnique: false,
      shouldRecordSignedIn: false,
    };
  }
}

export function claimSignedInSession(
  session: StorageLike | null,
  dateKey: string
): boolean {
  try {
    if (!session) return false;
    if (session.getItem(ANALYTICS_SESSION_VISIT_KEY) !== dateKey) return false;
    if (session.getItem(ANALYTICS_SESSION_SIGNED_IN_KEY) === dateKey) return false;
    session.setItem(ANALYTICS_SESSION_SIGNED_IN_KEY, dateKey);
    return true;
  } catch {
    return false;
  }
}

export function claimTitleViewInSession(
  session: StorageLike | null,
  clipId: string,
  dateKey: string
): boolean {
  const cleanId = clipId.trim();
  if (!cleanId) return false;
  try {
    if (!session) return false;
    const raw = session.getItem(ANALYTICS_SESSION_TITLES_KEY);
    let parsed: { date?: string; ids?: string[] } = {};
    if (raw) {
      const candidate = JSON.parse(raw);
      if (candidate && typeof candidate === 'object') {
        parsed = candidate as { date?: string; ids?: string[] };
      }
    }
    const existingIds =
      parsed.date === dateKey && Array.isArray(parsed.ids)
        ? parsed.ids.filter((id): id is string => typeof id === 'string')
        : [];
    if (existingIds.includes(cleanId)) {
      return false;
    }
    const nextIds = [...existingIds.slice(-99), cleanId];
    session.setItem(
      ANALYTICS_SESSION_TITLES_KEY,
      JSON.stringify({ date: dateKey, ids: nextIds })
    );
    return true;
  } catch {
    return false;
  }
}

export function buildLastNDaysSeries(
  dailyRecords: SiteAnalyticsDaily[],
  days = 14,
  todayKey: string = getBrasiliaDateKey()
): DailySeriesPoint[] {
  const byDate = new Map<string, SiteAnalyticsDaily>();
  for (const record of dailyRecords) {
    byDate.set(record.date, record);
  }

  const points: DailySeriesPoint[] = [];
  for (let offset = -(days - 1); offset <= 0; offset += 1) {
    const date = shiftDateKey(todayKey, offset);
    const hit = byDate.get(date);
    points.push({
      date,
      shortLabel: formatShortBrDate(date),
      visits: hit?.visits ?? 0,
      uniqueVisitors: hit?.uniqueVisitors ?? 0,
      titleViews: hit?.titleViews ?? 0,
      signedInVisits: hit?.signedInVisits ?? 0,
    });
  }
  return points;
}

export function summarizeAnalyticsPeriods(
  dailyRecords: SiteAnalyticsDaily[],
  todayKey: string = getBrasiliaDateKey()
): AnalyticsPeriodSummary {
  const byDate = new Map<string, SiteAnalyticsDaily>();
  for (const record of dailyRecords) {
    byDate.set(record.date, record);
  }

  const today = byDate.get(todayKey);
  let last7DaysVisits = 0;
  let last7DaysUnique = 0;
  let last30DaysVisits = 0;
  let last30DaysUnique = 0;

  for (let offset = -29; offset <= 0; offset += 1) {
    const key = shiftDateKey(todayKey, offset);
    const hit = byDate.get(key);
    if (!hit) continue;
    last30DaysVisits += hit.visits;
    last30DaysUnique += hit.uniqueVisitors;
    if (offset >= -6) {
      last7DaysVisits += hit.visits;
      last7DaysUnique += hit.uniqueVisitors;
    }
  }

  return {
    todayVisits: today?.visits ?? 0,
    todayUnique: today?.uniqueVisitors ?? 0,
    todayTitleViews: today?.titleViews ?? 0,
    last7DaysVisits,
    last7DaysUnique,
    last30DaysVisits,
    last30DaysUnique,
  };
}
