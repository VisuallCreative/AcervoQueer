import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  Check,
  Copy,
  Crown,
  Heart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { fetchSupportData } from '../services/supportService';
import { DonationEntry, RankedDonor, SupportConfig } from '../types';
import {
  calculateMonthlyGoal,
  DEFAULT_SUPPORT_CONFIG,
  formatBrl,
  formatDonationDatePtBr,
  getPixKeyTypeLabel,
  rankTopDonors,
} from '../utils/support';

const IMPACT_PILLARS = [
  {
    index: '01',
    title: 'Domínio e infraestrutura',
    description:
      'Ajuda a manter acervoqueer.site no ar o ano inteiro, com acesso gratuito e rápido para quem visita.',
  },
  {
    index: '02',
    title: 'Estabilidade no player',
    description:
      'Permite manter alternativas de reprodução e evoluir o site para diminuir quedas e limites de visualização.',
  },
  {
    index: '03',
    title: 'Curadoria e novidades',
    description:
      'Garante tempo dedicado para pesquisar filmes e séries, revisar legendas, atualizar capas e organizar novas coleções.',
  },
];

function getTierStyles(tier: RankedDonor['tier']) {
  if (tier === 'ouro') {
    return {
      border: 'border-[#f5c451]/45',
      bg: 'bg-gradient-to-b from-[#f5c451]/[0.14] via-[#f5c451]/[0.05] to-transparent',
      accent: 'text-[#fde68a]',
      label: '1º lugar · Ouro',
      Icon: Crown,
    };
  }
  if (tier === 'prata') {
    return {
      border: 'border-slate-200/30',
      bg: 'bg-gradient-to-b from-slate-200/[0.10] via-slate-200/[0.03] to-transparent',
      accent: 'text-slate-200',
      label: '2º lugar · Prata',
      Icon: Trophy,
    };
  }
  return {
    border: 'border-amber-500/30',
    bg: 'bg-gradient-to-b from-amber-500/[0.10] via-amber-500/[0.03] to-transparent',
    accent: 'text-amber-300',
    label: '3º lugar · Bronze',
    Icon: Award,
  };
}

export function SupportPage() {
  const { isAdmin } = useCatalog();
  const [config, setConfig] = useState<SupportConfig>(DEFAULT_SUPPORT_CONFIG);
  const [donations, setDonations] = useState<DonationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadNotice, setLoadNotice] = useState<string | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const loadData = async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadNotice(null);
    const result = await fetchSupportData({ forceRefresh });
    setConfig(result.config);
    setDonations(result.donations);
    if (result.error) setLoadNotice(result.error);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    void loadData(false);
  }, []);

  const topDonors = useMemo(() => rankTopDonors(donations, 25), [donations]);
  const podiumDonors = useMemo(() => topDonors.slice(0, 3), [topDonors]);
  const restDonors = useMemo(() => topDonors.slice(3), [topDonors]);
  const goalSummary = useMemo(
    () => calculateMonthlyGoal(donations, config.monthlyGoalBrl),
    [donations, config.monthlyGoalBrl]
  );
  const recentDonations = useMemo(() => donations.slice(0, 6), [donations]);
  const effectivePixKey = config.pixKey.trim();
  const effectiveExternalUrl = config.externalUrl.trim() || DEFAULT_SUPPORT_CONFIG.externalUrl;
  const effectiveExternalLabel =
    config.externalUrl.trim() && config.externalLabel.trim()
      ? config.externalLabel.trim()
      : DEFAULT_SUPPORT_CONFIG.externalLabel;

  const handleCopyPix = async () => {
    if (!config.pixKey) return;
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(config.pixKey);
      setCopiedPix(true);
      window.setTimeout(() => setCopiedPix(false), 2600);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = config.pixKey;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (ok) {
          setCopiedPix(true);
          window.setTimeout(() => setCopiedPix(false), 2600);
        } else {
          setCopyError(true);
        }
      } catch {
        setCopyError(true);
      }
    }
  };

  const handleCopyExternalLink = async () => {
    if (!effectiveExternalUrl) return;
    try {
      await navigator.clipboard.writeText(effectiveExternalUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // Ignore silent clipboard errors
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14 pb-8 space-y-10 sm:space-y-12">
      {/* Editorial Hero */}
      <section className="glass-panel rounded-3xl overflow-hidden">
        <div className="px-6 sm:px-10" aria-hidden="true">
          <div className="h-[2px] w-full spectrum-rule opacity-90 rounded-full" />
        </div>
        <div className="px-6 sm:px-10 lg:px-12 py-10 sm:py-12">
          <div className="max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#fde68a] inline-flex items-center gap-2 mb-3">
              <Heart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Apoio voluntário · Curadoria independente
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-medium leading-[1.08] tracking-tight text-[#f4f7fb]">
              Apoie o Acervo Queer
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#c5d4e8] leading-relaxed max-w-2xl">
              {config.introMessage || DEFAULT_SUPPORT_CONFIG.introMessage}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#contribuir"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_12px_28px_-10px_rgba(56,189,248,0.45)] hover:bg-white transition-colors"
              >
                <Heart className="w-4 h-4" aria-hidden="true" />
                Contribuir agora
              </a>
              <a
                href="#top-apoiadores"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium border border-white/20 bg-white/[0.05] text-[#e2ecf8] rounded-xl hover:bg-white/[0.11] hover:text-white transition-colors"
              >
                <Trophy className="w-4 h-4 text-[#fde68a]" aria-hidden="true" />
                Ver Top Apoiadores
              </a>
              {isAdmin && (
                <Link
                  to="/admin?aba=apoios"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#7dd3fc] hover:text-white transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  Gerenciar apoios
                </Link>
              )}
            </div>
          </div>

          {goalSummary.goalBrl > 0 && (
            <div className="mt-9 pt-7 border-t border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-[#9db0cb]">
                    {config.goalLabel || DEFAULT_SUPPORT_CONFIG.goalLabel} ·{' '}
                    <span className="capitalize">{goalSummary.monthLabel}</span>
                  </p>
                  <p className="mt-1 font-serif text-2xl sm:text-3xl text-[#f4f7fb] tabular-nums">
                    {formatBrl(goalSummary.raisedBrl)}{' '}
                    <span className="text-base sm:text-lg text-[#8fa4c2] font-sans font-normal">
                      de {formatBrl(goalSummary.goalBrl)}
                    </span>
                  </p>
                </div>
                <div className="text-xs sm:text-sm text-[#c5d4e8] tabular-nums">
                  <span className="font-semibold text-[#fde68a]">{goalSummary.percent}%</span> da meta
                  {goalSummary.supportersCount > 0 && (
                    <span className="text-[#8fa4c2]">
                      {' '}
                      · {goalSummary.supportersCount}{' '}
                      {goalSummary.supportersCount === 1 ? 'apoio no mês' : 'apoios no mês'}
                    </span>
                  )}
                </div>
              </div>
              <div
                className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden border border-white/[0.08]"
                role="progressbar"
                aria-valuenow={goalSummary.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Progresso da meta mensal: ${goalSummary.percent}%`}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#f5c451] via-[#38bdf8] to-[#34d399] transition-all duration-700 ease-out"
                  style={{ width: `${goalSummary.percent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {loadNotice && (
        <p className="text-xs text-[#9db0cb] text-center" role="status">
          {loadNotice}
        </p>
      )}

      {/* Main 2-column grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Contribution panel */}
        <div id="contribuir" className="lg:col-span-5 scroll-mt-24 space-y-6">
          <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="pb-4 border-b border-white/10">
              <p className="text-xs uppercase tracking-[0.14em] text-[#38bdf8] mb-1">
                Contribuição direta
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
                Como apoiar o site
              </h2>
            </div>

            {loading ? (
              <div className="py-10 flex items-center justify-center">
                <div className="w-6 h-6 rounded-full border-2 border-white/15 border-t-[#38bdf8] animate-spin" />
              </div>
            ) : (
              <div className="space-y-5">
                {effectivePixKey && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#fde68a]">
                        Pix · {getPixKeyTypeLabel(config.pixKeyType)}
                      </span>
                      {config.pixCity && (
                        <span className="text-xs text-[#8fa4c2]">{config.pixCity}</span>
                      )}
                    </div>

                    <div className="rounded-2xl border border-white/15 bg-[#050b18]/75 p-4">
                      <p className="font-mono text-xs sm:text-sm text-[#f4f7fb] break-all select-all leading-relaxed">
                        {effectivePixKey}
                      </p>
                      {config.pixHolderName && (
                        <p className="mt-2.5 pt-2.5 border-t border-white/10 text-xs text-[#9db0cb]">
                          Titular:{' '}
                          <span className="text-[#e2ecf8] font-medium">{config.pixHolderName}</span>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyPix}
                      className="w-full h-12 px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_12px_28px_-10px_rgba(245,196,81,0.35)] hover:bg-white transition-all"
                    >
                      {copiedPix ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                          {config.pixKeyType === 'copia_cola'
                            ? 'Código Pix copiado!'
                            : 'Chave Pix copiada!'}
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" aria-hidden="true" />
                          {config.pixKeyType === 'copia_cola'
                            ? 'Copiar Pix Copia e Cola'
                            : 'Copiar chave Pix'}
                        </>
                      )}
                    </button>

                    {copyError && (
                      <p className="text-xs text-rose-300" role="alert">
                        Não foi possível copiar automaticamente. Selecione e copie a chave acima.
                      </p>
                    )}
                  </div>
                )}

                {effectiveExternalUrl && (
                  <div className={effectivePixKey ? 'pt-4 border-t border-white/10 space-y-3' : 'space-y-4'}>
                    {!effectivePixKey && (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#fde68a]">
                            Pix seguro · LivePix
                          </span>
                          <span className="text-xs text-[#8fa4c2]">Instantâneo</span>
                        </div>
                        <div className="rounded-2xl border border-white/15 bg-[#050b18]/75 p-4 flex items-center justify-between gap-3">
                          <p className="font-mono text-xs sm:text-sm text-[#f4f7fb] truncate select-all">
                            {effectiveExternalUrl.replace(/^https?:\/\//i, '')}
                          </p>
                          <button
                            type="button"
                            onClick={handleCopyExternalLink}
                            aria-label="Copiar link de apoio"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/15 bg-white/[0.06] text-[#cbd9ec] hover:text-white hover:bg-white/[0.12] transition-colors shrink-0"
                          >
                            {copiedLink ? (
                              <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </>
                    )}
                    <a
                      href={effectiveExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={
                        effectivePixKey
                          ? 'w-full h-12 px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/12 text-[#f0f7ff] hover:bg-[#38bdf8]/22 transition-colors'
                          : 'w-full h-12 px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_12px_28px_-10px_rgba(245,196,81,0.38)] hover:bg-white transition-all'
                      }
                    >
                      <Heart className="w-4 h-4" aria-hidden="true" />
                      <span>{effectiveExternalLabel}</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </div>
                )}

                {config.instructions && (
                  <p className="text-xs text-[#9db0cb] leading-relaxed pt-3 border-t border-white/10">
                    {config.instructions}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="glass-panel rounded-3xl p-6 sm:p-7">
            <h3 className="font-serif text-xl text-[#f4f7fb] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#fde68a]" aria-hidden="true" />
              Qualquer valor faz diferença
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-[#9db0cb] leading-relaxed">
              O Acervo Queer continuará aberto para todo mundo. Apoiar é totalmente opcional — e compartilhar o site com amigas e amigos também ajuda muito o projeto a crescer.
            </p>
          </div>
        </div>

        {/* Right: Top Apoiadores leaderboard */}
        <div id="top-apoiadores" className="lg:col-span-7 scroll-mt-24 space-y-6">
          <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[#fde68a] mb-1 inline-flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  Mural de gratidão
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
                  Top Apoiadores
                </h2>
              </div>

              <div className="flex items-center gap-4">
                {goalSummary.allTimeCount > 0 && (
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[#8fa4c2]">
                      Total confirmado
                    </p>
                    <p className="text-sm font-semibold text-[#f4f7fb] tabular-nums">
                      {formatBrl(goalSummary.allTimeRaisedBrl)} · {goalSummary.allTimeCount}{' '}
                      {goalSummary.allTimeCount === 1 ? 'apoio' : 'apoios'}
                    </p>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => void loadData(true)}
                  disabled={refreshing}
                  aria-label="Atualizar ranking de apoiadores"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-white/15 bg-white/[0.05] text-[#cbd9ec] hover:text-white hover:bg-white/[0.1] disabled:opacity-50 transition-colors"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-12 flex items-center justify-center">
                <div className="w-6 h-6 rounded-full border-2 border-white/15 border-t-[#fde68a] animate-spin" />
              </div>
            ) : topDonors.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-3">
                <Trophy className="w-10 h-10 text-[#fde68a]/60 mx-auto" aria-hidden="true" />
                <h3 className="font-serif text-2xl text-[#f4f7fb]">
                  O pódio está pronto para quem chegar primeiro
                </h3>
                <p className="text-sm text-[#9db0cb] max-w-md mx-auto leading-relaxed">
                  Ainda não há apoios públicos registrados aqui. Assim que a curadoria confirmar as primeiras contribuições, os nomes e o ranking aparecem automaticamente.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Top 3 Podium */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-stretch">
                  {podiumDonors.map((donor) => {
                    const style = getTierStyles(donor.tier);
                    const Icon = style.Icon;
                    return (
                      <article
                        key={`${donor.rank}-${donor.displayName}`}
                        className={`rounded-2xl border ${style.border} ${style.bg} p-4 sm:p-5 flex flex-col justify-between gap-3`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span
                              className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${style.accent} tabular-nums`}
                            >
                              {style.label}
                            </span>
                            <Icon className={`w-4 h-4 shrink-0 ${style.accent}`} aria-hidden="true" />
                          </div>
                          <h3 className="font-serif text-xl font-semibold text-[#f4f7fb] leading-snug break-words">
                            {donor.displayName}
                          </h3>
                          {donor.latestMessage && (
                            <p className="mt-2 text-xs text-[#c5d4e8] italic leading-relaxed line-clamp-3">
                              “{donor.latestMessage}”
                            </p>
                          )}
                        </div>
                        <div className="pt-3 border-t border-white/10 flex items-baseline justify-between gap-2">
                          <span className={`text-lg font-semibold tabular-nums ${style.accent}`}>
                            {formatBrl(donor.totalBrl)}
                          </span>
                          <span className="text-[11px] text-[#8fa4c2] tabular-nums">
                            {donor.donationCount}{' '}
                            {donor.donationCount === 1 ? 'apoio' : 'apoios'}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Remaining ranked supporters */}
                {restDonors.length > 0 && (
                  <ol className="divide-y divide-white/[0.08] border-t border-white/10">
                    {restDonors.map((donor) => (
                      <li
                        key={`${donor.rank}-${donor.displayName}`}
                        className="py-3.5 flex items-start sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                          <span className="w-7 text-sm font-mono font-semibold text-[#8fa4c2] tabular-nums shrink-0 pt-0.5 sm:pt-0">
                            #{donor.rank}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#f4f7fb] truncate">
                              {donor.displayName}
                            </p>
                            {donor.latestMessage && (
                              <p className="text-xs text-[#9db0cb] italic truncate mt-0.5">
                                “{donor.latestMessage}”
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold text-[#e2ecf8] tabular-nums">
                            {formatBrl(donor.totalBrl)}
                          </p>
                          <p className="text-[11px] text-[#8fa4c2] tabular-nums">
                            {donor.donationCount}{' '}
                            {donor.donationCount === 1 ? 'apoio' : 'apoios'}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>

          {/* Recent contributions */}
          {recentDonations.length > 0 && (
            <div className="glass-panel rounded-3xl p-6 sm:p-8">
              <div className="pb-4 border-b border-white/10 flex items-baseline justify-between gap-3">
                <h2 className="font-serif text-2xl font-medium text-[#f4f7fb]">
                  Apoios recentes
                </h2>
                <span className="text-xs text-[#8fa4c2] tabular-nums">
                  Últimos {recentDonations.length}
                </span>
              </div>
              <ul className="divide-y divide-white/[0.08]">
                {recentDonations.map((entry) => (
                  <li key={entry.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#f4f7fb]">
                        {entry.isAnonymous ? 'Apoiador anônimo' : entry.donorName}
                      </p>
                      {entry.message && (
                        <p className="mt-1 text-xs text-[#c5d4e8] italic leading-relaxed">
                          “{entry.message}”
                        </p>
                      )}
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end gap-3 sm:gap-0.5 shrink-0 text-right">
                      <span className="text-sm font-semibold text-[#7dd3fc] tabular-nums">
                        {formatBrl(entry.amountBrl)}
                      </span>
                      <span className="text-[11px] text-[#8fa4c2] tabular-nums">
                        {formatDonationDatePtBr(entry.donatedAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Transparency / Impact section */}
      <section className="glass-panel rounded-3xl p-6 sm:p-10">
        <div className="pb-6 border-b border-white/10 max-w-2xl">
          <p className="text-xs uppercase tracking-[0.14em] text-[#38bdf8] mb-1">
            Transparência
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
            Para onde vai cada contribuição
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {IMPACT_PILLARS.map((pillar) => (
            <div key={pillar.index} className="space-y-2">
              <p className="font-mono text-xs text-[#fde68a] tracking-[0.12em] tabular-nums">
                {pillar.index}
              </p>
              <h3 className="font-serif text-xl font-medium text-[#f4f7fb]">
                {pillar.title}
              </h3>
              <p className="text-sm text-[#9db0cb] leading-relaxed">
                {pillar.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
