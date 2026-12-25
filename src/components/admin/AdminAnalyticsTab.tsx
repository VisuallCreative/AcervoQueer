import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Eye,
  Film,
  Play,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { PosterImage } from '../PosterImage';
import { useCatalog } from '../../context/CatalogContext';
import {
  AdminAnalyticsDashboardData,
  fetchAdminAnalyticsDashboard,
} from '../../services/analyticsService';
import {
  buildLastNDaysSeries,
  summarizeAnalyticsPeriods,
} from '../../utils/analytics';
import { getClipPath } from '../../utils/clipSlug';

function formatNumber(n: number): string {
  try {
    return new Intl.NumberFormat('pt-BR').format(n);
  } catch {
    return String(n);
  }
}

export function AdminAnalyticsTab() {
  const { clips } = useCatalog();
  const [data, setData] = useState<AdminAnalyticsDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await fetchAdminAnalyticsDashboard(30, 15);
      setData(result);
    } catch {
      setError('Não foi possível carregar os dados de acesso agora.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(false);
  }, [loadAnalytics]);

  const series = useMemo(
    () => buildLastNDaysSeries(data?.daily ?? [], 14),
    [data?.daily]
  );

  const periods = useMemo(
    () => summarizeAnalyticsPeriods(data?.daily ?? []),
    [data?.daily]
  );

  const maxDailyVisits = useMemo(
    () => Math.max(1, ...series.map((p) => p.visits)),
    [series]
  );

  const activePoint = useMemo(() => {
    if (selectedDate) {
      const match = series.find((p) => p.date === selectedDate);
      if (match) return match;
    }
    return series[series.length - 1] ?? null;
  }, [series, selectedDate]);

  const clipMap = useMemo(() => {
    const map = new Map(clips.map((c) => [c.id, c]));
    return map;
  }, [clips]);

  const signedInShare = useMemo(() => {
    const total = data?.summary.totalVisits ?? 0;
    const signed = data?.summary.signedInVisits ?? 0;
    if (total <= 0) return 0;
    return Math.min(100, Math.round((signed / total) * 100));
  }, [data?.summary]);

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-panel rounded-2xl h-28" />
          ))}
        </div>
        <div className="glass-panel rounded-3xl h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb]">
            Acessos e audiência
          </h2>
          <p className="text-xs sm:text-sm text-[#9db0cb] mt-0.5">
            Contagem em tempo real sem cookies invasivos e sem contar visitas de administrador ou bots.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void loadAnalytics(true)}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-xl text-xs font-medium glass-panel text-[#cbd9ec] hover:text-white disabled:opacity-50 transition-colors"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {refreshing ? 'Atualizando...' : 'Atualizar'}
        </button>
      </div>

      {data?.permissionDenied && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300/35 bg-amber-950/25 px-5 py-4 flex items-start gap-3"
        >
          <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm space-y-1">
            <p className="font-semibold text-amber-100">
              Falta publicar as novas regras do Firestore
            </p>
            <p className="text-amber-100/80 text-xs leading-relaxed">
              Para começar a registrar e exibir os acessos reais do site, publique as regras atualizadas do arquivo <code className="text-amber-200">firestore.rules</code> no Console do Firebase (Firestore → Rules) do projeto <strong className="text-amber-50">acervo-queer</strong>.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300/35 bg-rose-950/25 px-5 py-3.5 text-sm text-rose-100"
        >
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#9db0cb]">
            <span>Acessos totais</span>
            <Eye className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl sm:text-4xl font-medium text-[#f4f7fb] tabular-nums">
            {formatNumber(data?.summary.totalVisits ?? 0)}
          </p>
          <p className="text-[11px] text-[#7dd3fc] tabular-nums">
            {formatNumber(periods.last30DaysVisits)} nos últimos 30 dias
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#9db0cb]">
            <span>Visitantes únicos</span>
            <Users className="w-4 h-4 text-[#60a5fa]" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl sm:text-4xl font-medium text-[#f4f7fb] tabular-nums">
            {formatNumber(data?.summary.uniqueVisitors ?? 0)}
          </p>
          <p className="text-[11px] text-[#9db0cb] tabular-nums">
            {formatNumber(periods.last7DaysUnique)} únicos em 7 dias
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#9db0cb]">
            <span>Acessos hoje</span>
            <TrendingUp className="w-4 h-4 text-emerald-300" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl sm:text-4xl font-medium text-[#f4f7fb] tabular-nums">
            {formatNumber(periods.todayVisits)}
          </p>
          <p className="text-[11px] text-emerald-300/90 tabular-nums">
            {formatNumber(periods.todayUnique)} visitantes únicos hoje
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#9db0cb]">
            <span>Títulos abertos</span>
            <Play className="w-4 h-4 text-[#e879a9]" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl sm:text-4xl font-medium text-[#f4f7fb] tabular-nums">
            {formatNumber(data?.summary.totalTitleViews ?? 0)}
          </p>
          <p className="text-[11px] text-[#9db0cb] tabular-nums">
            {formatNumber(periods.todayTitleViews)} abertos hoje
          </p>
        </div>
      </div>

      {/* Period summary + signed-in share */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
        <div className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#9db0cb]">Últimos 7 dias</p>
            <p className="text-xl font-semibold text-[#f4f7fb] tabular-nums mt-0.5">
              {formatNumber(periods.last7DaysVisits)} acessos
            </p>
          </div>
          <span className="text-xs font-medium text-[#7dd3fc] tabular-nums">
            {formatNumber(periods.last7DaysUnique)} únicos
          </span>
        </div>

        <div className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#9db0cb]">Últimos 30 dias</p>
            <p className="text-xl font-semibold text-[#f4f7fb] tabular-nums mt-0.5">
              {formatNumber(periods.last30DaysVisits)} acessos
            </p>
          </div>
          <span className="text-xs font-medium text-[#7dd3fc] tabular-nums">
            {formatNumber(periods.last30DaysUnique)} únicos
          </span>
        </div>

        <div className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-[#9db0cb] inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
              Sessões com conta
            </p>
            <p className="text-xl font-semibold text-[#f4f7fb] tabular-nums mt-0.5">
              {formatNumber(data?.summary.signedInVisits ?? 0)}
            </p>
          </div>
          <span className="text-xs font-semibold text-[#38bdf8] tabular-nums shrink-0">
            {signedInShare}%
          </span>
        </div>
      </div>

      {/* 14-day chart */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
            <h3 className="font-serif text-xl sm:text-2xl font-medium text-[#f4f7fb]">
              Acessos nos últimos 14 dias
            </h3>
          </div>

          {activePoint && (
            <div className="text-xs text-[#cbd9ec] flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span className="font-semibold text-white">{activePoint.shortLabel}</span>
              <span>{formatNumber(activePoint.visits)} acessos</span>
              <span className="text-[#7dd3fc]">
                {formatNumber(activePoint.uniqueVisitors)} únicos
              </span>
              <span className="text-[#f5a3c7]">
                {formatNumber(activePoint.titleViews)} títulos
              </span>
            </div>
          )}
        </div>

        <div className="h-44 sm:h-52 flex items-end justify-between gap-1.5 sm:gap-2.5 pt-4 border-b border-white/10 pb-2">
          {series.map((point) => {
            const pct = point.visits > 0 ? Math.max(6, Math.round((point.visits / maxDailyVisits) * 100)) : 2;
            const isSelected = activePoint?.date === point.date;
            return (
              <button
                key={point.date}
                type="button"
                onClick={() => setSelectedDate(point.date)}
                onMouseEnter={() => setSelectedDate(point.date)}
                aria-label={`${point.shortLabel}: ${point.visits} acessos, ${point.uniqueVisitors} únicos`}
                className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group focus-visible:outline-none"
              >
                <div className="w-full flex items-end justify-center flex-1 min-h-0">
                  <div
                    className={`w-full max-w-[28px] rounded-t-lg transition-all duration-200 ${
                      point.visits === 0
                        ? 'bg-white/[0.08]'
                        : isSelected
                        ? 'bg-gradient-to-t from-[#3b82f6] to-[#7dd3fc] shadow-[0_0_20px_-4px_rgba(56,189,248,0.85)]'
                        : 'bg-[#3b82f6]/55 group-hover:bg-[#38bdf8]/80'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] tabular-nums transition-colors ${
                    isSelected ? 'text-white font-semibold' : 'text-[#7e92b0]'
                  }`}
                >
                  {point.shortLabel.slice(0, 2)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Top accessed titles */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
            <h3 className="font-serif text-xl sm:text-2xl font-medium text-[#f4f7fb]">
              Títulos mais acessados
            </h3>
          </div>
          <span className="text-xs text-[#9db0cb] tabular-nums">
            Top {data?.topTitles.length ?? 0}
          </span>
        </div>

        {(data?.topTitles.length ?? 0) === 0 ? (
          <p className="text-sm text-[#9db0cb] py-4">
            Ainda não há visualizações de títulos registradas. Assim que os visitantes abrirem filmes ou séries, os mais vistos aparecem aqui.
          </p>
        ) : (
          <ol className="space-y-2">
            {data!.topTitles.map((entry, idx) => {
              const clip = clipMap.get(entry.clipId);
              const href = clip ? getClipPath(clip, clips) : `/trecho/${encodeURIComponent(entry.clipId)}`;
              return (
                <li key={entry.clipId}>
                  <Link
                    to={href}
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] transition-colors"
                  >
                    <span className="w-6 text-center font-mono text-xs text-[#7e92b0] tabular-nums shrink-0">
                      {idx + 1}
                    </span>
                    {clip && (
                      <div className="w-10 h-14 rounded-lg overflow-hidden shrink-0">
                        <PosterImage
                          src={clip.posterUrl}
                          alt={clip.title}
                          title={clip.title}
                          aspectClass="w-full h-full"
                          compact
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#f4f7fb] truncate">
                        {clip?.title ?? entry.clipId}
                      </p>
                      <p className="text-xs text-[#9db0cb] truncate">
                        {clip
                          ? `${clip.productionType === 'serie' ? 'Série' : 'Filme'}${clip.year ? ` · ${clip.year}` : ''}`
                          : 'Título removido do catálogo'}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-[#7dd3fc] tabular-nums shrink-0 pr-1">
                      {formatNumber(entry.views)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <p className="text-xs text-[#7e92b0] leading-relaxed px-1">
        Para relatórios mais detalhados por cidade, aparelho e origem de tráfego, você também pode consultar o painel do Google Analytics vinculado ao projeto.
      </p>
    </div>
  );
}
