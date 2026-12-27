import { DonationEntry, PixKeyType, RankedDonor, SupportConfig } from '../types';

export const PIX_KEY_TYPES: { value: PixKeyType; label: string }[] = [
  { value: 'random', label: 'Chave aleatória' },
  { value: 'email', label: 'E-mail' },
  { value: 'phone', label: 'Telefone / Celular' },
  { value: 'cpf', label: 'CPF' },
  { value: 'cnpj', label: 'CNPJ' },
  { value: 'copia_cola', label: 'Pix Copia e Cola' },
];

export const DEFAULT_SUPPORT_CONFIG: SupportConfig = {
  enabled: true,
  pixKey: '',
  pixKeyType: 'random',
  pixHolderName: '',
  pixCity: '',
  externalUrl: 'https://livepix.gg/acervoquueer',
  externalLabel: 'Apoiar no LivePix',
  monthlyGoalBrl: 0,
  goalLabel: 'Meta mensal para manter e evoluir o site',
  introMessage:
    'O Acervo Queer é independente e gratuito. Qualquer contribuição ajuda a cobrir domínio, infraestrutura e novas melhorias para toda a comunidade assistir com mais estabilidade.',
  instructions:
    'Ao apoiar pelo LivePix, você paga via Pix com mais discrição e pode enviar seu nome ou @arroba e um recadinho para entrar no mural de Top Apoiadores.',
  updatedAtMs: 0,
};

export function getPixKeyTypeLabel(type: PixKeyType): string {
  return PIX_KEY_TYPES.find((item) => item.value === type)?.label || 'Chave Pix';
}

export function formatBrl(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatBrlExact(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function getBrasiliaDateKey(now: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(now);
    const year = parts.find((p) => p.type === 'year')?.value || '2026';
    const month = parts.find((p) => p.type === 'month')?.value || '01';
    const day = parts.find((p) => p.type === 'day')?.value || '01';
    return `${year}-${month}-${day}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function formatDonationDatePtBr(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [year, month, day] = dateKey.split('-');
  return `${day}/${month}/${year}`;
}

export function isValidDonationDateKey(dateKey: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test((dateKey || '').trim());
}

export function isSafeExternalSupportUrl(url: string | undefined): boolean {
  const clean = (url || '').trim();
  if (!clean) return false;
  if (clean.length > 300) return false;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizePixKeyType(raw: unknown): PixKeyType {
  if (
    raw === 'email' ||
    raw === 'cpf' ||
    raw === 'cnpj' ||
    raw === 'phone' ||
    raw === 'random' ||
    raw === 'copia_cola'
  ) {
    return raw;
  }
  return 'random';
}

export function sanitizeSupportConfig(raw: Partial<SupportConfig> | Record<string, unknown>): SupportConfig {
  const goalNum = Number(raw.monthlyGoalBrl);
  const safeGoal =
    Number.isFinite(goalNum) && goalNum >= 0 ? Math.min(100000, Math.round(goalNum * 100) / 100) : 0;

  return {
    enabled: Boolean(raw.enabled),
    pixKey: typeof raw.pixKey === 'string' ? raw.pixKey.trim().slice(0, 500) : '',
    pixKeyType: normalizePixKeyType(raw.pixKeyType),
    pixHolderName:
      typeof raw.pixHolderName === 'string' ? raw.pixHolderName.trim().slice(0, 120) : '',
    pixCity: typeof raw.pixCity === 'string' ? raw.pixCity.trim().slice(0, 80) : '',
    externalUrl:
      typeof raw.externalUrl === 'string' && isSafeExternalSupportUrl(raw.externalUrl)
        ? raw.externalUrl.trim().slice(0, 300)
        : '',
    externalLabel:
      typeof raw.externalLabel === 'string' && raw.externalLabel.trim()
        ? raw.externalLabel.trim().slice(0, 40)
        : 'Apoiar online',
    monthlyGoalBrl: safeGoal,
    goalLabel:
      typeof raw.goalLabel === 'string' && raw.goalLabel.trim()
        ? raw.goalLabel.trim().slice(0, 120)
        : DEFAULT_SUPPORT_CONFIG.goalLabel,
    introMessage:
      typeof raw.introMessage === 'string' && raw.introMessage.trim()
        ? raw.introMessage.trim().slice(0, 500)
        : DEFAULT_SUPPORT_CONFIG.introMessage,
    instructions:
      typeof raw.instructions === 'string'
        ? raw.instructions.trim().slice(0, 400)
        : DEFAULT_SUPPORT_CONFIG.instructions,
    updatedAtMs:
      typeof raw.updatedAtMs === 'number' && Number.isFinite(raw.updatedAtMs)
        ? raw.updatedAtMs
        : 0,
  };
}

export function parseBrlAmount(raw: string | number): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw * 100) / 100 : NaN;
  }
  const clean = String(raw || '')
    .trim()
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '');
  if (!clean) return NaN;

  // Accept "100,50", "1.200,50", "100.50", or "25"
  let normalized = clean;
  if (clean.includes(',') && clean.includes('.')) {
    normalized = clean.replace(/\./g, '').replace(',', '.');
  } else if (clean.includes(',')) {
    normalized = clean.replace(',', '.');
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return NaN;
  return Math.round(parsed * 100) / 100;
}

export interface DonationValidationResult {
  valid: boolean;
  error?: string;
  data?: {
    donorName: string;
    amountBrl: number;
    message: string;
    donatedAt: string;
    isAnonymous: boolean;
  };
}

export function validateDonationInput(input: {
  donorName: string;
  amountBrl: string | number;
  message?: string;
  donatedAt?: string;
  isAnonymous: boolean;
}): DonationValidationResult {
  const isAnonymous = Boolean(input.isAnonymous);
  const rawName = (input.donorName || '').trim();
  const donorName = isAnonymous ? 'Apoiador anônimo' : rawName.slice(0, 80);

  if (!isAnonymous && donorName.length < 2) {
    return { valid: false, error: 'Informe o nome ou @arroba de quem apoiou (mínimo 2 caracteres).' };
  }

  const amountBrl = parseBrlAmount(input.amountBrl);
  if (!Number.isFinite(amountBrl) || amountBrl <= 0) {
    return { valid: false, error: 'Informe um valor de apoio maior que zero.' };
  }
  if (amountBrl > 50000) {
    return { valid: false, error: 'Valor máximo por registro: R$ 50.000,00.' };
  }

  const donatedAt = (input.donatedAt || getBrasiliaDateKey()).trim();
  if (!isValidDonationDateKey(donatedAt)) {
    return { valid: false, error: 'Data inválida. Use o formato AAAA-MM-DD.' };
  }

  const message = (input.message || '').trim().slice(0, 240);

  return {
    valid: true,
    data: {
      donorName,
      amountBrl,
      message,
      donatedAt,
      isAnonymous,
    },
  };
}

export function rankTopDonors(donations: DonationEntry[], maxResults = 25): RankedDonor[] {
  const grouped = new Map<
    string,
    {
      displayName: string;
      totalBrl: number;
      donationCount: number;
      latestMessage: string;
      latestDonatedAt: string;
      latestCreatedAtMs: number;
    }
  >();

  for (const entry of donations) {
    if (entry.isAnonymous) continue;
    const displayName = (entry.donorName || '').trim();
    if (!displayName) continue;
    const amount = Number(entry.amountBrl);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const key = displayName.toLowerCase();
    const existing = grouped.get(key);
    const isNewer =
      !existing ||
      entry.donatedAt > existing.latestDonatedAt ||
      (entry.donatedAt === existing.latestDonatedAt && entry.createdAtMs >= existing.latestCreatedAtMs);

    if (!existing) {
      grouped.set(key, {
        displayName,
        totalBrl: Math.round(amount * 100) / 100,
        donationCount: 1,
        latestMessage: entry.message || '',
        latestDonatedAt: entry.donatedAt,
        latestCreatedAtMs: entry.createdAtMs,
      });
    } else {
      existing.totalBrl = Math.round((existing.totalBrl + amount) * 100) / 100;
      existing.donationCount += 1;
      if (isNewer) {
        existing.displayName = displayName;
        existing.latestDonatedAt = entry.donatedAt;
        existing.latestCreatedAtMs = entry.createdAtMs;
        if (entry.message) {
          existing.latestMessage = entry.message;
        }
      } else if (!existing.latestMessage && entry.message) {
        existing.latestMessage = entry.message;
      }
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => {
      if (b.totalBrl !== a.totalBrl) return b.totalBrl - a.totalBrl;
      if (b.donationCount !== a.donationCount) return b.donationCount - a.donationCount;
      return b.latestDonatedAt.localeCompare(a.latestDonatedAt);
    })
    .slice(0, maxResults)
    .map((item, idx) => {
      const rank = idx + 1;
      const tier: RankedDonor['tier'] =
        rank === 1 ? 'ouro' : rank === 2 ? 'prata' : rank === 3 ? 'bronze' : 'apoiador';
      return {
        rank,
        displayName: item.displayName,
        totalBrl: item.totalBrl,
        donationCount: item.donationCount,
        latestMessage: item.latestMessage,
        latestDonatedAt: item.latestDonatedAt,
        tier,
      };
    });
}

export interface MonthlyGoalSummary {
  monthKey: string;
  monthLabel: string;
  raisedBrl: number;
  goalBrl: number;
  percent: number;
  supportersCount: number;
  allTimeRaisedBrl: number;
  allTimeCount: number;
}

export function calculateMonthlyGoal(
  donations: DonationEntry[],
  monthlyGoalBrl: number,
  now: Date = new Date()
): MonthlyGoalSummary {
  const monthKey = getBrasiliaDateKey(now).slice(0, 7);
  let raisedBrl = 0;
  let allTimeRaisedBrl = 0;
  let supportersCount = 0;

  for (const entry of donations) {
    const amount = Number(entry.amountBrl);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    allTimeRaisedBrl += amount;
    if ((entry.donatedAt || '').startsWith(monthKey)) {
      raisedBrl += amount;
      supportersCount += 1;
    }
  }

  raisedBrl = Math.round(raisedBrl * 100) / 100;
  allTimeRaisedBrl = Math.round(allTimeRaisedBrl * 100) / 100;
  const goalBrl = Number.isFinite(monthlyGoalBrl) && monthlyGoalBrl > 0 ? monthlyGoalBrl : 0;
  const percent = goalBrl > 0 ? Math.min(100, Math.round((raisedBrl / goalBrl) * 100)) : 0;

  let monthLabel = monthKey;
  try {
    const [year, month] = monthKey.split('-').map(Number);
    const ref = new Date(Date.UTC(year, (month || 1) - 1, 15));
    monthLabel = new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(ref);
  } catch {
    // Keep YYYY-MM fallback
  }

  return {
    monthKey,
    monthLabel,
    raisedBrl,
    goalBrl,
    percent,
    supportersCount,
    allTimeRaisedBrl,
    allTimeCount: donations.length,
  };
}

export function hasActivePaymentMethod(config: SupportConfig): boolean {
  return Boolean(config.enabled && (config.pixKey.trim() || config.externalUrl.trim()));
}
