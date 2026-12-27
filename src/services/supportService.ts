import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DonationEntry, SupportConfig } from '../types';
import {
  DEFAULT_SUPPORT_CONFIG,
  sanitizeSupportConfig,
  validateDonationInput,
} from '../utils/support';

const SUPPORT_CACHE_KEY = 'acervo_support_cache_v1';
const SUPPORT_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours to protect Spark free quota

export interface SupportSnapshot {
  config: SupportConfig;
  donations: DonationEntry[];
  loadedFromCache: boolean;
  error?: string;
}

interface StoredSupportCache {
  savedAt: number;
  config: SupportConfig;
  donations: DonationEntry[];
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }
  return Date.now();
}

function makeDonationId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `don-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function readSupportCache(): StoredSupportCache | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SUPPORT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSupportCache>;
    if (
      !parsed ||
      typeof parsed.savedAt !== 'number' ||
      !parsed.config ||
      !Array.isArray(parsed.donations)
    ) {
      return null;
    }
    return {
      savedAt: parsed.savedAt,
      config: sanitizeSupportConfig(parsed.config),
      donations: parsed.donations,
    };
  } catch {
    return null;
  }
}

function writeSupportCache(config: SupportConfig, donations: DonationEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const payload: StoredSupportCache = {
      savedAt: Date.now(),
      config,
      donations,
    };
    window.localStorage.setItem(SUPPORT_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearSupportCache(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SUPPORT_CACHE_KEY);
    }
  } catch {
    // Ignore
  }
}

function mapDonationDoc(id: string, data: Record<string, unknown>): DonationEntry {
  const isAnonymous = Boolean(data.isAnonymous);
  const rawName = typeof data.donorName === 'string' ? data.donorName.trim() : '';
  return {
    id,
    donorName: isAnonymous ? 'Apoiador anônimo' : rawName || 'Apoiador',
    amountBrl: typeof data.amountBrl === 'number' && Number.isFinite(data.amountBrl) ? data.amountBrl : 0,
    message: typeof data.message === 'string' ? data.message : '',
    donatedAt: typeof data.donatedAt === 'string' ? data.donatedAt : '',
    isAnonymous,
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

function sortDonationsDesc(list: DonationEntry[]): DonationEntry[] {
  return [...list].sort((a, b) => {
    if (b.donatedAt !== a.donatedAt) return b.donatedAt.localeCompare(a.donatedAt);
    return b.createdAtMs - a.createdAtMs;
  });
}

let inFlightSupportFetch: Promise<SupportSnapshot> | null = null;

export async function fetchSupportData(options?: { forceRefresh?: boolean }): Promise<SupportSnapshot> {
  const cached = readSupportCache();
  const isCacheFresh = Boolean(cached && Date.now() - cached.savedAt < SUPPORT_CACHE_TTL_MS);

  if (!options?.forceRefresh && cached && isCacheFresh) {
    return {
      config: cached.config,
      donations: sortDonationsDesc(cached.donations),
      loadedFromCache: true,
    };
  }

  if (inFlightSupportFetch) {
    return inFlightSupportFetch;
  }

  inFlightSupportFetch = (async (): Promise<SupportSnapshot> => {
    try {
      const [configSnap, donationsSnap] = await Promise.all([
        getDoc(doc(db, 'settings', 'support')),
        getDocs(query(collection(db, 'donations'), limit(60))),
      ]);

      const config = configSnap.exists()
        ? sanitizeSupportConfig({
            ...(configSnap.data() as Record<string, unknown>),
            updatedAtMs: toMs(configSnap.data()?.updatedAt),
          })
        : { ...DEFAULT_SUPPORT_CONFIG };

      const donations = sortDonationsDesc(
        donationsSnap.docs
          .map((d) => mapDonationDoc(d.id, d.data() as Record<string, unknown>))
          .filter((item) => item.amountBrl > 0)
      );

      writeSupportCache(config, donations);

      return {
        config,
        donations,
        loadedFromCache: false,
      };
    } catch (err) {
      console.warn('Could not load support data from Firestore:', err);
      if (cached) {
        return {
          config: cached.config,
          donations: sortDonationsDesc(cached.donations),
          loadedFromCache: true,
          error: 'Exibindo dados salvos localmente.',
        };
      }
      return {
        config: { ...DEFAULT_SUPPORT_CONFIG },
        donations: [],
        loadedFromCache: false,
        error: 'Não foi possível carregar os dados de apoio no momento.',
      };
    } finally {
      inFlightSupportFetch = null;
    }
  })();

  return inFlightSupportFetch;
}

export async function saveSupportConfig(input: Partial<SupportConfig>): Promise<SupportConfig> {
  const clean = sanitizeSupportConfig(input);
  const payload = {
    enabled: clean.enabled,
    pixKey: clean.pixKey,
    pixKeyType: clean.pixKeyType,
    pixHolderName: clean.pixHolderName,
    pixCity: clean.pixCity,
    externalUrl: clean.externalUrl,
    externalLabel: clean.externalLabel,
    monthlyGoalBrl: clean.monthlyGoalBrl,
    goalLabel: clean.goalLabel,
    introMessage: clean.introMessage,
    instructions: clean.instructions,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'settings', 'support'), payload, { merge: false });
    const cached = readSupportCache();
    const updatedConfig: SupportConfig = { ...clean, updatedAtMs: Date.now() };
    writeSupportCache(updatedConfig, cached?.donations || []);
    return updatedConfig;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/support');
  }
}

export interface DonationInput {
  donorName: string;
  amountBrl: string | number;
  message?: string;
  donatedAt?: string;
  isAnonymous: boolean;
}

export async function createDonation(input: DonationInput): Promise<DonationEntry> {
  const validation = validateDonationInput(input);
  if (!validation.valid || !validation.data) {
    throw new Error(validation.error || 'Dados de apoio inválidos.');
  }

  const donationId = makeDonationId();
  const nowMs = Date.now();
  const payload = {
    donorName: validation.data.donorName,
    amountBrl: validation.data.amountBrl,
    message: validation.data.message,
    donatedAt: validation.data.donatedAt,
    isAnonymous: validation.data.isAnonymous,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'donations', donationId), payload);
    const created: DonationEntry = {
      id: donationId,
      ...validation.data,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };
    const cached = readSupportCache();
    writeSupportCache(
      cached?.config || { ...DEFAULT_SUPPORT_CONFIG },
      sortDonationsDesc([created, ...(cached?.donations || [])])
    );
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `donations/${donationId}`);
  }
}

export async function updateDonation(
  donationId: string,
  input: DonationInput
): Promise<DonationEntry> {
  const validation = validateDonationInput(input);
  if (!validation.valid || !validation.data) {
    throw new Error(validation.error || 'Dados de apoio inválidos.');
  }

  const nowMs = Date.now();
  const payload = {
    donorName: validation.data.donorName,
    amountBrl: validation.data.amountBrl,
    message: validation.data.message,
    donatedAt: validation.data.donatedAt,
    isAnonymous: validation.data.isAnonymous,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'donations', donationId), payload);
    const cached = readSupportCache();
    const existing = cached?.donations.find((item) => item.id === donationId);
    const updated: DonationEntry = {
      id: donationId,
      ...validation.data,
      createdAtMs: existing?.createdAtMs || nowMs,
      updatedAtMs: nowMs,
    };
    if (cached) {
      const nextList = sortDonationsDesc(
        cached.donations.map((item) => (item.id === donationId ? updated : item))
      );
      writeSupportCache(cached.config, nextList);
    }
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `donations/${donationId}`);
  }
}

export async function deleteDonation(donationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'donations', donationId));
    const cached = readSupportCache();
    if (cached) {
      writeSupportCache(
        cached.config,
        cached.donations.filter((item) => item.id !== donationId)
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `donations/${donationId}`);
  }
}
