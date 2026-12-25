import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Flag, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import {
  deleteVideoReport,
  fetchVideoReports,
  updateVideoReportStatus,
} from '../../services/catalogService';
import { useCatalog } from '../../context/CatalogContext';
import { VideoReportItem, VideoReportStatus } from '../../types';
import { getClipPath } from '../../utils/clipSlug';
import { getReportReasonLabel } from '../../utils/videoReports';

type ReportFilter = 'open' | 'resolved' | 'all';

function formatDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export function AdminReportsTab() {
  const { clips } = useCatalog();
  const [items, setItems] = useState<VideoReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReportFilter>('open');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchVideoReports();
      setItems(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setError(
          'As regras do Firestore ainda não liberaram a coleção "reports". Atualize as regras no Console do Firebase.'
        );
      } else {
        setError('Não foi possível carregar os reportes agora.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const counts = useMemo(() => {
    let open = 0;
    let resolved = 0;
    for (const item of items) {
      if (item.status === 'resolved') resolved += 1;
      else open += 1;
    }
    return { open, resolved, all: items.length };
  }, [items]);

  const visibleItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.status === filter);
  }, [items, filter]);

  const handleToggleStatus = async (item: VideoReportItem) => {
    const next: VideoReportStatus = item.status === 'resolved' ? 'open' : 'resolved';
    setBusyId(item.id);
    setError(null);
    try {
      await updateVideoReportStatus(item.id, next);
      setItems((prev) =>
        prev.map((entry) => (entry.id === item.id ? { ...entry, status: next } : entry))
      );
    } catch {
      setError('Não foi possível atualizar o status deste reporte.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await deleteVideoReport(id);
      setItems((prev) => prev.filter((entry) => entry.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setError('Não foi possível remover este reporte.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#f4f7fb]">
            Reportes de vídeo
          </h2>
          <p className="text-sm text-[#9db0cb] mt-1">
            Avisos enviados por visitantes sobre vídeo trocado, falta de legenda, áudio ou erro ao reproduzir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/10">
            {(
              [
                { id: 'open', label: `Abertos (${counts.open})` },
                { id: 'resolved', label: `Resolvidos (${counts.resolved})` },
                { id: 'all', label: `Todos (${counts.all})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                  filter === opt.id ? 'bg-[#3b82f6] text-white' : 'text-[#9db0cb] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadReports}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium glass-panel rounded-xl text-[#cbd9ec] hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Atualizar
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#e879a9]/35 bg-[#1e121c]/80 px-5 py-4 text-sm text-[#f8c8de]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-panel rounded-2xl h-24 animate-pulse" />
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="glass-panel rounded-3xl py-14 px-6 text-center">
          <Flag className="w-9 h-9 text-rose-300/80 mx-auto mb-3" aria-hidden="true" />
          <p className="font-serif text-2xl text-[#f4f7fb]">
            {filter === 'open'
              ? 'Nenhum reporte em aberto'
              : filter === 'resolved'
              ? 'Nenhum reporte marcado como resolvido'
              : 'Nenhum reporte recebido ainda'}
          </p>
          <p className="text-sm text-[#9db0cb] mt-1.5">
            Quando alguém reportar um problema na página de um filme ou série, ele aparecerá aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const isBusy = busyId === item.id;
            const isConfirming = confirmDeleteId === item.id;
            return (
              <div
                key={item.id}
                className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={getClipPath(item.clipId, clips)}
                      className="font-serif text-xl text-[#f4f7fb] hover:text-[#7dd3fc] transition-colors break-words"
                    >
                      {item.clipTitle}
                    </Link>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/[0.08] text-[#cbd9ec]">
                      {item.productionType === 'serie' ? 'Série' : 'Filme'}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200">
                      {getReportReasonLabel(item.reason)}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                        item.status === 'resolved'
                          ? 'bg-[#3b82f6]/20 text-[#7dd3fc]'
                          : 'bg-amber-400/15 text-amber-200'
                      }`}
                    >
                      {item.status === 'resolved' ? 'Resolvido' : 'Aberto'}
                    </span>
                  </div>

                  {item.episodeLabel && (
                    <p className="text-xs font-medium text-[#7dd3fc]">{item.episodeLabel}</p>
                  )}

                  {item.details && (
                    <p className="text-xs sm:text-sm text-[#cbd9ec] leading-relaxed break-words">
                      {item.details}
                    </p>
                  )}

                  <p className="text-[11px] text-[#8fa4c2]">
                    {formatDate(item.createdAtMs)}
                    {item.contact ? ` · Contato: ${item.contact}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/admin?editar=${encodeURIComponent(item.clipId)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-white/[0.06] border border-white/15 text-[#cbd9ec] hover:text-white hover:bg-white/[0.12] transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
                    Editar título
                  </Link>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleStatus(item)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors disabled:opacity-60 ${
                      item.status === 'resolved'
                        ? 'bg-white/[0.06] border-white/15 text-[#cbd9ec] hover:text-white hover:bg-white/[0.12]'
                        : 'bg-[#3b82f6]/20 border-[#38bdf8]/40 text-[#dbeafe] hover:bg-[#3b82f6]/30 hover:text-white'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    {item.status === 'resolved' ? 'Reabrir' : 'Marcar como resolvido'}
                  </button>

                  {isConfirming ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(item.id)}
                        className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#db2777] text-white hover:bg-[#be185d] transition-colors disabled:opacity-60"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 text-xs font-medium rounded-xl text-[#9db0cb] hover:text-white"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Remover reporte de ${item.clipTitle}`}
                      className="p-2 rounded-xl text-[#e879a9] hover:bg-[#db2777]/20 transition-colors disabled:opacity-60"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
