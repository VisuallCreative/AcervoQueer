import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Inbox, RotateCcw, Trash2 } from 'lucide-react';
import {
  deleteTitleSuggestion,
  fetchTitleSuggestions,
  updateTitleSuggestionStatus,
} from '../../services/catalogService';
import { TitleSuggestionItem, TitleSuggestionStatus } from '../../types';

type SuggestionFilter = 'pending' | 'added' | 'all';

function formatDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export function AdminSuggestionsTab() {
  const [items, setItems] = useState<TitleSuggestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<SuggestionFilter>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadSuggestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTitleSuggestions();
      setItems(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setError('As regras do Firestore ainda não liberaram a coleção "suggestions". Atualize as regras no Console do Firebase.');
      } else {
        setError('Não foi possível carregar as sugestões agora.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSuggestions();
  }, [loadSuggestions]);

  const counts = useMemo(() => {
    let pending = 0;
    let added = 0;
    for (const item of items) {
      if (item.status === 'added') added += 1;
      else pending += 1;
    }
    return { pending, added, all: items.length };
  }, [items]);

  const visibleItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.status === filter);
  }, [items, filter]);

  const handleToggleStatus = async (item: TitleSuggestionItem) => {
    const next: TitleSuggestionStatus = item.status === 'added' ? 'pending' : 'added';
    setBusyId(item.id);
    setError(null);
    try {
      await updateTitleSuggestionStatus(item.id, next);
      setItems((prev) =>
        prev.map((entry) => (entry.id === item.id ? { ...entry, status: next } : entry))
      );
    } catch {
      setError('Não foi possível atualizar o status desta sugestão.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await deleteTitleSuggestion(id);
      setItems((prev) => prev.filter((entry) => entry.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setError('Não foi possível remover esta sugestão.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#f4f7fb]">
            Sugestões do público
          </h2>
          <p className="text-sm text-[#9db0cb] mt-1">
            Títulos enviados quando alguém não encontrou o filme ou série na busca.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/10">
            {(
              [
                { id: 'pending', label: `Pendentes (${counts.pending})` },
                { id: 'added', label: `Adicionadas (${counts.added})` },
                { id: 'all', label: `Todas (${counts.all})` },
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
            onClick={loadSuggestions}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium glass-panel rounded-xl text-[#cbd9ec] hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Atualizar
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-[#e879a9]/35 bg-[#1e121c]/80 px-5 py-4 text-sm text-[#f8c8de]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-panel rounded-2xl h-20 animate-pulse" />
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="glass-panel rounded-3xl py-14 px-6 text-center">
          <Inbox className="w-9 h-9 text-[#60a5fa]/80 mx-auto mb-3" aria-hidden="true" />
          <p className="font-serif text-2xl text-[#f4f7fb]">
            {filter === 'pending'
              ? 'Nenhuma sugestão pendente'
              : filter === 'added'
              ? 'Nenhuma sugestão marcada como adicionada'
              : 'Nenhuma sugestão recebida ainda'}
          </p>
          <p className="text-sm text-[#9db0cb] mt-1.5">
            Quando alguém sugerir um título pela busca, ele aparecerá aqui.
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
                className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-xl text-[#f4f7fb] break-words">
                      {item.title}
                    </h3>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/[0.08] text-[#cbd9ec]">
                      {item.productionType === 'serie' ? 'Série' : 'Filme'}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                        item.status === 'added'
                          ? 'bg-[#3b82f6]/20 text-[#7dd3fc]'
                          : 'bg-[#e879a9]/15 text-[#f4b6d1]'
                      }`}
                    >
                      {item.status === 'added' ? 'Adicionada' : 'Pendente'}
                    </span>
                  </div>

                  {item.note && (
                    <p className="text-xs sm:text-sm text-[#cbd9ec] leading-relaxed">
                      {item.note}
                    </p>
                  )}

                  <p className="text-[11px] text-[#8fa4c2]">
                    {formatDate(item.createdAtMs)}
                    {item.contact ? ` · Contato: ${item.contact}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleStatus(item)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors disabled:opacity-60 ${
                      item.status === 'added'
                        ? 'bg-white/[0.06] border-white/15 text-[#cbd9ec] hover:text-white hover:bg-white/[0.12]'
                        : 'bg-[#3b82f6]/20 border-[#38bdf8]/40 text-[#dbeafe] hover:bg-[#3b82f6]/30 hover:text-white'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    {item.status === 'added' ? 'Reabrir' : 'Marcar como adicionada'}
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
                      aria-label={`Remover sugestão ${item.title}`}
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
