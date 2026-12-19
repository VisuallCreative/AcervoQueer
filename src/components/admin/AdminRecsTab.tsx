import { FormEvent, useState } from 'react';
import { AlertCircle, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import {
  createRecommendation,
  deleteRecommendation,
  RecommendationInput,
  updateRecommendation,
} from '../../services/catalogService';
import { ProductionType, RecommendationItem } from '../../types';
import {
  CONTENT_WARNING_OPTIONS,
  ContentWarningType,
  getContentWarningBadge,
  hasContentWarning,
} from '../../utils/contentWarning';
import { PosterUploadField } from './PosterUploadField';

const EMPTY_REC: RecommendationInput = {
  title: '',
  productionType: 'filme',
  year: '',
  posterUrl: '',
  synopsis: '',
  representation: '',
  curatorReview: '',
  rating: '',
  categoryIds: ['filmes-lgbtqiapn'],
  externalUrl: '',
  isFeatured: true,
  isDemo: false,
  contentWarning: 'none',
  contentWarningNote: '',
};

export function AdminRecsTab() {
  const { recommendations, categories, user, refreshCatalog } = useCatalog();
  const [form, setForm] = useState<RecommendationInput>(EMPTY_REC);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const toggleCategory = (slug: string) => {
    setForm((prev) => {
      const exists = prev.categoryIds.includes(slug);
      if (exists) return { ...prev, categoryIds: prev.categoryIds.filter((s) => s !== slug) };
      if (prev.categoryIds.length >= 10) return prev;
      return { ...prev, categoryIds: [...prev.categoryIds, slug] };
    });
  };

  const handleEdit = (rec: RecommendationItem) => {
    setEditingId(rec.id);
    setFeedback(null);
    setForm({
      title: rec.title,
      productionType: rec.productionType,
      year: rec.year,
      posterUrl: rec.posterUrl,
      synopsis: rec.synopsis,
      representation: rec.representation,
      curatorReview: rec.curatorReview,
      rating: rec.rating,
      categoryIds: rec.categoryIds,
      externalUrl: rec.externalUrl,
      isFeatured: rec.isFeatured,
      isDemo: rec.isDemo,
      contentWarning: rec.contentWarning || 'none',
      contentWarningNote: rec.contentWarningNote || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!user) return;
    if (!form.title.trim() || !form.year.trim() || !form.synopsis.trim() || !form.curatorReview.trim()) {
      setFeedback({ type: 'error', text: 'Preencha título, ano, sinopse e sua avaliação.' });
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateRecommendation(editingId, { ...form, isDemo: false });
        setFeedback({ type: 'success', text: 'Recomendação atualizada.' });
      } else {
        await createRecommendation({ ...form, isDemo: false }, user.uid);
        setFeedback({ type: 'success', text: 'Recomendação publicada.' });
      }
      setEditingId(null);
      setForm(EMPTY_REC);
      await refreshCatalog();
    } catch {
      setFeedback({ type: 'error', text: 'Não foi possível salvar a recomendação.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteRecommendation(id);
      setPendingDeleteId(null);
      setFeedback({ type: 'success', text: 'Recomendação excluída.' });
      await refreshCatalog();
    } catch {
      setFeedback({ type: 'error', text: 'Erro ao excluir recomendação.' });
    }
  };

  return (
    <div className="space-y-12">
      <form
        onSubmit={handleSubmit}
        className="glass-panel rounded-3xl p-5 sm:p-7 space-y-4"
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f0f5fc]">
            {editingId ? 'Editar recomendação' : 'Nova recomendação'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_REC);
              }}
              className="text-xs text-[#8fa4c2] hover:text-white underline underline-offset-4"
            >
              Cancelar edição
            </button>
          )}
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
              feedback.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
                : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="rec-title" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Nome da produção *
            </label>
            <input
              id="rec-title"
              type="text"
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full h-10 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
          <div>
            <label htmlFor="rec-year" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Ano de lançamento *
            </label>
            <input
              id="rec-year"
              type="text"
              required
              maxLength={10}
              value={form.year}
              onChange={(e) => setForm({ ...form, year: e.target.value })}
              placeholder="2024"
              className="w-full h-10 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc] tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="rec-type" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Tipo de produção
            </label>
            <select
              id="rec-type"
              value={form.productionType}
              onChange={(e) => setForm({ ...form, productionType: e.target.value as ProductionType })}
              className="w-full h-10 px-3 glass-input rounded-xl text-sm text-[#f0f5fc]"
            >
              <option value="filme">Filme</option>
              <option value="serie">Série</option>
            </select>
          </div>
          <div>
            <label htmlFor="rec-rep" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Representatividade presente *
            </label>
            <input
              id="rec-rep"
              type="text"
              required
              maxLength={160}
              value={form.representation}
              onChange={(e) => setForm({ ...form, representation: e.target.value })}
              placeholder="Ex.: Casal sáfico"
              className="w-full h-10 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
          <div>
            <label htmlFor="rec-rating" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Avaliação curta
            </label>
            <input
              id="rec-rating"
              type="text"
              maxLength={30}
              value={form.rating}
              onChange={(e) => setForm({ ...form, rating: e.target.value })}
              placeholder="Ex.: 5/5 ou Imperdível"
              className="w-full h-10 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <PosterUploadField
            id="rec-poster"
            label="Pôster ou capa (URL ou galeria)"
            value={form.posterUrl}
            onChange={(nextUrl) => setForm({ ...form, posterUrl: nextUrl })}
          />
          <div>
            <label htmlFor="rec-ext" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Link oficial / onde assistir (opcional)
            </label>
            <input
              id="rec-ext"
              type="url"
              maxLength={600}
              value={form.externalUrl}
              onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
              placeholder="https://..."
              className="w-full h-10 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="rec-synopsis" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Sinopse curta *
            </label>
            <textarea
              id="rec-synopsis"
              required
              rows={2}
              maxLength={800}
              value={form.synopsis}
              onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
              className="w-full p-3 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>

          <div>
            <label htmlFor="rec-review" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Sua avaliação ou comentário *
            </label>
            <textarea
              id="rec-review"
              required
              rows={2}
              maxLength={800}
              value={form.curatorReview}
              onChange={(e) => setForm({ ...form, curatorReview: e.target.value })}
              className="w-full p-3 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-[#c5d4e8] mb-2">Categorias</span>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const active = form.categoryIds.includes(cat.slug);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.slug)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-xs rounded-xl border transition-colors ${
                    active
                      ? 'bg-[#3b82f6]/20 border-[#38bdf8] text-white'
                      : 'bg-[#060d1c]/70 border-sky-200/15 text-[#9db0cb] hover:text-white'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
          <div>
            <label htmlFor="rec-warning" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Aviso de conteúdo (aplica blur leve no pôster)
            </label>
            <select
              id="rec-warning"
              value={form.contentWarning || 'none'}
              onChange={(e) =>
                setForm({
                  ...form,
                  contentWarning: e.target.value as ContentWarningType,
                  contentWarningNote:
                    e.target.value === 'none' ? '' : form.contentWarningNote || '',
                })
              }
              className="w-full h-10 px-3 glass-input rounded-xl text-sm text-[#f0f5fc]"
            >
              {CONTENT_WARNING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          {hasContentWarning(form.contentWarning) && (
            <div>
              <label htmlFor="rec-warning-note" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
                Detalhe do aviso (opcional)
              </label>
              <input
                id="rec-warning-note"
                type="text"
                maxLength={160}
                value={form.contentWarningNote || ''}
                onChange={(e) => setForm({ ...form, contentWarningNote: e.target.value })}
                placeholder="Ex.: Temas sensíveis ou cenas fortes"
                className="w-full h-10 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#060d1c] bg-[#f0f5fc] rounded-xl shadow-[0_10px_24px_-10px_rgba(56,189,248,0.5)] hover:bg-white disabled:opacity-50 transition-all"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {saving ? 'Salvando...' : editingId ? 'Salvar recomendação' : 'Publicar recomendação'}
        </button>
      </form>

      <div className="glass-panel rounded-3xl p-6 sm:p-8">
        <h3 className="font-serif text-2xl text-[#f4f7fb] mb-4">
          Recomendações ({recommendations.length})
        </h3>
        {recommendations.length === 0 ? (
          <p className="text-sm text-[#9db0cb] py-4">
            Nenhuma recomendação cadastrada ainda.
          </p>
        ) : (
        <div className="divide-y divide-white/10">
          {recommendations.map((rec) => (
            <div key={rec.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="font-serif text-xl text-[#f4f7fb] truncate">
                  {rec.title}
                </p>
                <p className="text-xs text-[#9db0cb] mt-0.5 break-words sm:truncate">
                  {rec.productionType === 'serie' ? 'Série' : 'Filme'} · {rec.year} · {rec.representation}
                  {rec.rating ? ` · ${rec.rating}` : ''}
                  {getContentWarningBadge(rec.contentWarning)
                    ? ` · ${getContentWarningBadge(rec.contentWarning)}`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEdit(rec)}
                  aria-label={`Editar ${rec.title}`}
                  className="p-2 rounded-xl border border-white/15 text-[#cbd9ec] hover:text-white hover:bg-white/10"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                {pendingDeleteId === rec.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.id)}
                      className="px-3 py-1.5 text-xs font-medium bg-[#db2777] text-white rounded-xl"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(null)}
                      className="px-2 py-1.5 text-xs text-[#9db0cb]"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(rec.id)}
                    aria-label={`Excluir ${rec.title}`}
                    className="p-2 rounded-xl border border-white/15 text-[#e879a9] hover:bg-[#db2777]/20"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  );
}
